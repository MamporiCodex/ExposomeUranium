import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the ExposomeUranium exposure science interface", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>ExposomeUranium \| Uranium Mine Exposure Science<\/title>/i);
  assert.match(html, /Occupational health, hygiene, radiation and exposome control/);
  assert.match(html, /Exposure risk index/);
  assert.match(html, /Respirable crystalline silica/);
  assert.match(html, /Radon progeny/);
  assert.match(html, /Radiation workers/);
  assert.match(html, /IAEA and Namibian radiation compliance matrix/);
  assert.match(html, /Atomic Energy and Radiation Protection Act, 2005/);
  assert.match(html, /IAEA GSR Part 3 Basic Safety Standards/);
  assert.match(html, /Source-to-health traceability/);
  assert.match(html, /Exposome logic/);
  assert.match(html, /Risk-based occupational medicine execution program/);
  assert.match(html, /Exposure modelling software/);
  assert.match(html, /Exposure decision analytics engine/);
  assert.match(html, /Mine-to-community exposure science model/);
  assert.match(html, /Uranium mining bio-monitoring and health signal program/);
  assert.match(html, /DustTrak DRX Aerosol Monitor 8533/);
  assert.match(html, /OEL and radiation reference library/);
  assert.match(html, /Crusher baghouse differential pressure out of range/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Your site is taking shape/i);
});

test("keeps starter preview code out of the finished app", async () => {
  const [page, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /ExposomeUranium/);
  assert.match(page, /Personal Sampling/);
  assert.match(page, /Area Monitoring/);
  assert.match(page, /Medical Surveillance/);
  assert.match(page, /Exposure Modelling/);
  assert.match(page, /Statistical Analysis/);
  assert.match(page, /Biological Monitoring/);
  assert.match(page, /Community Exposure/);
  assert.match(page, /Uranium Programs/);
  assert.match(page, /OEL Library/);
  assert.match(page, /Compliance Matrix/);
  assert.match(page, /Add Monitoring Record/);
  assert.match(page, /Add Corrective Action/);
  assert.match(page, /Master occupational medical surveillance/);
  assert.match(page, /SEG Bayesian Exposure Rating/);
  assert.match(page, /Monte Carlo Simulation/);
  assert.match(page, /Bayesian Updating/);
  assert.match(page, /AIHA Decision Framework/);
  assert.match(page, /JASP Analysis Pack/);
  assert.match(page, /ExpoStats \/ IH Bayesian Tools/);
  assert.match(page, /Fence-line Dust and Radionuclide Model/);
  assert.match(page, /Cumulative Community Exposome/);
  assert.match(page, /Uranium in Urine Bioassay/);
  assert.match(page, /Renal Function Surveillance/);
  assert.match(page, /Electronic Personal Dosimeter/);
  assert.match(page, /AirChek TOUCH personal sampling pump/);
  assert.match(page, /Svantek/);
  assert.match(page, /Trolex/);
  assert.match(page, /NIOSH REL TWA 0\.2 mg\/m3/);
  assert.match(page, /OSHA PEL 50 ug\/m3/);
  assert.match(page, /Radiation Worker Dose Program/);
  assert.match(page, /Radon and Progeny Control Program/);
  assert.match(page, /Uranium Bioassay and Renal Health Program/);
  assert.match(page, /Ore Dust, Silica and Respiratory Program/);
  assert.match(page, /Exposome Reconstruction and Case Review/);
  assert.match(page, /window.localStorage/);
  assert.match(page, /closeAction/);
  assert.match(layout, /ExposomeUranium \| Uranium Mine Exposure Science/);
  assert.doesNotMatch(page, /SkeletonPreview|_sites-preview|codex-preview/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview|_sites-preview/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});
