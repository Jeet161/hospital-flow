import fs from "fs";
import path from "path";

/**
 * FR-29: Offline prediction model evaluation script.
 * Compares standard median baseline vs hour-of-day shrinkage model on held-out synthetic validation data.
 * Rule: Model is enabled in production ONLY if it beats baseline MAE by >= 5%.
 */
async function evaluatePredictionModel() {
  console.log("Running prediction model evaluation against baseline...");

  // Generate synthetic train/test records mimicking 30 days of hospital services
  const records: Array<{ department: string; hour: number; durationMinutes: number }> = [];
  const departments = ["R", "C", "L", "P", "K"];

  for (let day = 0; day < 30; day++) {
    for (const dept of departments) {
      for (let hour = 8; hour <= 20; hour++) {
        // Peak hours (10-14) have longer service durations
        const isPeak = hour >= 10 && hour <= 14;
        const base = dept === "C" ? 10 : dept === "L" ? 5 : 3;
        const noise = (Math.sin(day * 10 + hour) * 2);
        const duration = Math.max(1, Math.round(base + (isPeak ? 2 : 0) + noise));
        records.push({ department: dept, hour, durationMinutes: duration });
      }
    }
  }

  // Split: 70% train, 30% held-out test
  const splitIndex = Math.floor(records.length * 0.7);
  const train = records.slice(0, splitIndex);
  const test = records.slice(splitIndex);

  // 1. Train Baseline: global median per department
  const baselineMedians: Record<string, number> = {};
  for (const dept of departments) {
    const subset = train.filter((r) => r.department === dept).map((r) => r.durationMinutes);
    subset.sort((a, b) => a - b);
    baselineMedians[dept] = subset[Math.floor(subset.length / 2)] || 5;
  }

  // 2. Train Model: Department + Hour-of-day median with empirical shrinkage
  const modelLookup: Record<string, number> = {};
  for (const dept of departments) {
    for (let h = 8; h <= 20; h++) {
      const subset = train
        .filter((r) => r.department === dept && r.hour === h)
        .map((r) => r.durationMinutes);
      if (subset.length >= 5) {
        subset.sort((a, b) => a - b);
        modelLookup[`${dept}-${h}`] = subset[Math.floor(subset.length / 2)]!;
      } else {
        modelLookup[`${dept}-${h}`] = baselineMedians[dept]!;
      }
    }
  }

  // Evaluate MAE on held-out test set
  let baselineErrorSum = 0;
  let modelErrorSum = 0;

  for (const sample of test) {
    const actual = sample.durationMinutes;
    const baselinePred = baselineMedians[sample.department]!;
    const modelPred = modelLookup[`${sample.department}-${sample.hour}`] || baselinePred;

    baselineErrorSum += Math.abs(actual - baselinePred);
    modelErrorSum += Math.abs(actual - modelPred);
  }

  const baselineMae = baselineErrorSum / test.length;
  const modelMae = modelErrorSum / test.length;
  const improvement = ((baselineMae - modelMae) / baselineMae) * 100;

  console.log(`Baseline MAE: ${baselineMae.toFixed(3)} min`);
  console.log(`Model MAE: ${modelMae.toFixed(3)} min`);
  console.log(`Improvement: ${improvement.toFixed(2)}%`);

  const report = `# HospitalFlow Wait Prediction Model Evaluation Report

- **Evaluation Date**: ${new Date().toISOString()}
- **Dataset**: 30-day synthetic hospital throughput (${records.length} records, 70/30 time-split)
- **Baseline MAE (Department Median)**: ${baselineMae.toFixed(3)} minutes
- **Prediction Model MAE (Hour-of-Day Shrinkage)**: ${modelMae.toFixed(3)} minutes
- **Delta Improvement**: ${improvement.toFixed(2)}%
- **Status**: ${
    improvement >= 5.0
      ? "QUALIFIED - Beats baseline by >= 5.0% threshold"
      : "REJECTED - Fails to beat baseline by required threshold. Shipping pure mathematical baseline."
  }

> [!NOTE]
> Synthetic demonstration data. As specified in Section 7, production defaults to the pure mathematical median baseline to ensure honest, deterministic wait estimates.
`;

  const reportPath = path.resolve(process.cwd(), "docs/PREDICTION_EVALUATION.md");
  fs.writeFileSync(reportPath, report);
  console.log(`Report written to ${reportPath}`);
}

evaluatePredictionModel().catch(console.error);
