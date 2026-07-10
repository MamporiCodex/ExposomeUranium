// Supabase Edge Function: anchor pending evidence roots to the Hedera
// Consensus Service (HCS). Deploy with `supabase functions deploy anchor-evidence`.
//
// The Hedera operator PRIVATE KEY lives here as a function secret and NEVER in
// the browser. Set secrets:
//   supabase secrets set HEDERA_OPERATOR_ID=0.0.xxxx \
//     HEDERA_OPERATOR_KEY=302e... HEDERA_TOPIC_ID=0.0.yyyy \
//     HEDERA_NETWORK=testnet SERVICE_ROLE_KEY=<service_role>
//
// Invoke on a schedule (cron) or after each seal. For each pending eu_evidence
// row it submits the root hash as an HCS message and writes back the sequence
// number and consensus timestamp, flipping status to 'anchored'.

import { createClient } from "npm:@supabase/supabase-js@2";
import {
  Client,
  PrivateKey,
  TopicMessageSubmitTransaction,
} from "npm:@hashgraph/sdk@2";

Deno.serve(async (_req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SERVICE_ROLE_KEY")!;
  const operatorId = Deno.env.get("HEDERA_OPERATOR_ID")!;
  const operatorKey = Deno.env.get("HEDERA_OPERATOR_KEY")!;
  const topicId = Deno.env.get("HEDERA_TOPIC_ID")!;
  const network = Deno.env.get("HEDERA_NETWORK") ?? "testnet";

  const supabase = createClient(supabaseUrl, serviceKey);

  const client =
    network === "mainnet" ? Client.forMainnet() : Client.forTestnet();
  client.setOperator(operatorId, PrivateKey.fromString(operatorKey));

  const { data: pending, error } = await supabase
    .from("eu_evidence")
    .select("user_id, root_hash")
    .eq("status", "pending");

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const results: unknown[] = [];
  for (const row of pending ?? []) {
    try {
      const message = JSON.stringify({
        app: "exposome-uranium",
        kind: "exposure-evidence-root",
        root: row.root_hash,
      });
      const submit = await new TopicMessageSubmitTransaction()
        .setTopicId(topicId)
        .setMessage(message)
        .execute(client);
      const receipt = await submit.getReceipt(client);
      const record = await submit.getRecord(client);
      const consensus = record.consensusTimestamp?.toString() ?? null;

      await supabase
        .from("eu_evidence")
        .update({
          status: "anchored",
          hedera_network: network,
          hedera_topic_id: topicId,
          hedera_sequence: receipt.topicSequenceNumber?.toNumber() ?? null,
          consensus_timestamp: consensus,
          tx_id: submit.transactionId?.toString() ?? null,
        })
        .eq("user_id", row.user_id);

      results.push({ user_id: row.user_id, anchored: true });
    } catch (err) {
      await supabase
        .from("eu_evidence")
        .update({ status: "failed" })
        .eq("user_id", row.user_id);
      results.push({ user_id: row.user_id, anchored: false, error: String(err) });
    }
  }

  return new Response(JSON.stringify({ processed: results.length, results }), {
    headers: { "content-type": "application/json" },
  });
});
