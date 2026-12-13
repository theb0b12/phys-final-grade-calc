document.addEventListener("DOMContentLoaded", () => {
  const DEFAULTS = {
    discScore: 87.18,
    wDisc: 5,
    studioScore: 93.75,
    wStudio: 25,
    hwScore: 100,
    wHw: 10,
    wM1: 15,
    wM2: 15,
    wM3: 15,
    wFinal: 15,
    extraCredit: 0,
    globalMcqShare: 50,
    perExamSplitToggle: false,
    m1Mcq: 52,
    m1Frq: 52,
    m1McqShare: 50,
    m2Mcq: 52,
    m2Frq: 52,
    m2McqShare: 50,
    m3Mcq: 51,
    m3Frq: 51,
    m3McqShare: 50,
    f1Weight: 25,
    f1Score: 75,
    f2Weight: 25,
    f2Score: 75,
    f3Weight: 25,
    f3Score: 75,
    f4Weight: 25,
    f4Score: 75,
    targetCourseGrade: 80
  };

  const $ = (id) => document.getElementById(id);

  function num(id) {
    const val = parseFloat($(id).value);
    return Number.isFinite(val) ? val : 0;
  }

  // Syllabus rule: MC score on final section replaces corresponding midterm MC if higher
  function getEffectiveMcq(origMcq, finalSecScore) {
    return finalSecScore > origMcq ? finalSecScore : origMcq;
  }

  function calculateCourseGrade(sectionScores) {
    const rawWeights = [
      num("wDisc"),
      num("wStudio"),
      num("wHw"),
      num("wM1"),
      num("wM2"),
      num("wM3"),
      num("wFinal")
    ];
    const totalWeight = rawWeights.reduce((a, b) => a + b, 0) || 1;
    const [wDisc, wStudio, wHw, wM1, wM2, wM3, wFinal] = rawWeights.map((w) => w / totalWeight);

    const perExam = $("perExamSplitToggle").checked;
    const globalShare = num("globalMcqShare") / 100;

    const midterms = [
      {
        mcq: num("m1Mcq"),
        frq: num("m1Frq"),
        share: perExam ? num("m1McqShare") / 100 : globalShare,
        weight: wM1,
        secScore: sectionScores[0]
      },
      {
        mcq: num("m2Mcq"),
        frq: num("m2Frq"),
        share: perExam ? num("m2McqShare") / 100 : globalShare,
        weight: wM2,
        secScore: sectionScores[1]
      },
      {
        mcq: num("m3Mcq"),
        frq: num("m3Frq"),
        share: perExam ? num("m3McqShare") / 100 : globalShare,
        weight: wM3,
        secScore: sectionScores[2]
      }
    ];

    let baselineMidtermPts = 0;
    let effectiveMidtermPts = 0;

    const midtermDetails = midterms.map((m) => {
      const origTotal = m.mcq * m.share + m.frq * (1 - m.share);
      const effMcq = getEffectiveMcq(m.mcq, m.secScore);
      const effTotal = effMcq * m.share + m.frq * (1 - m.share);

      const origCoursePts = origTotal * m.weight;
      const effCoursePts = effTotal * m.weight;

      baselineMidtermPts += origCoursePts;
      effectiveMidtermPts += effCoursePts;

      return {
        origTotal,
        effTotal,
        effMcq,
        replaced: effMcq > m.mcq,
        courseBoost: effCoursePts - origCoursePts
      };
    });

    const fWeights = [num("f1Weight"), num("f2Weight"), num("f3Weight"), num("f4Weight")];
    const fSum = fWeights.reduce((a, b) => a + b, 0) || 1;
    const rawFinalScore = sectionScores.reduce(
      (acc, sc, idx) => acc + sc * (fWeights[idx] / fSum),
      0
    );

    const courseworkPts =
      num("discScore") * wDisc +
      num("studioScore") * wStudio +
      num("hwScore") * wHw;

    const finalCoursePts = rawFinalScore * wFinal;
    const extraCreditPts = num("extraCredit");

    const totalCourseGrade = courseworkPts + effectiveMidtermPts + finalCoursePts + extraCreditPts;
    const baselineCourseGrade = courseworkPts + baselineMidtermPts + finalCoursePts + extraCreditPts;

    return {
      totalCourseGrade,
      baselineCourseGrade,
      totalBoost: totalCourseGrade - baselineCourseGrade,
      rawFinalScore,
      midtermDetails,
      totalWeight,
      fSum
    };
  }

  // Syllabus letter grade scale (no minus grades)
  function getLetterGrade(pct) {
    if (pct >= 90) return "A";
    if (pct >= 87) return "B+";
    if (pct >= 80) return "B";
    if (pct >= 77) return "C+";
    if (pct >= 70) return "C";
    if (pct >= 67) return "D+";
    if (pct >= 60) return "D";
    return "F";
  }

  function updateUI() {
    $("globalSplitGroup").classList.toggle("hidden", $("perExamSplitToggle").checked);
    document.querySelectorAll(".split-override").forEach((el) => {
      el.classList.toggle("hidden", !$("perExamSplitToggle").checked);
    });

    const sectionScores = [num("f1Score"), num("f2Score"), num("f3Score"), num("f4Score")];

    ["f1", "f2", "f3", "f4"].forEach((prefix, i) => {
      $(`${prefix}ScoreVal`).textContent = `${sectionScores[i]}%`;
    });

    const res = calculateCourseGrade(sectionScores);

    const weightBadge = $("weightSumBadge");
    const roundedWeight = Math.round(res.totalWeight * 10) / 10;
    weightBadge.textContent = `Total: ${roundedWeight}%`;
    if (Math.abs(roundedWeight - 100) > 0.05) {
      weightBadge.className = "status-badge warn";
      $("normalizeBanner").classList.remove("hidden");
      $("weightSumText").textContent = `${roundedWeight}%`;
    } else {
      weightBadge.className = "status-badge ok";
      $("normalizeBanner").classList.add("hidden");
    }

    const fBadge = $("finalSectionSumBadge");
    const roundedFSum = Math.round(res.fSum * 10) / 10;
    fBadge.textContent = `Final Split: ${roundedFSum}%`;
    fBadge.className = Math.abs(roundedFSum - 100) > 0.05 ? "status-badge warn" : "status-badge ok";

    res.midtermDetails.forEach((detail, idx) => {
      const mNum = idx + 1;
      $(`m${mNum}OrigTotal`).textContent = `${detail.origTotal.toFixed(1)}%`;
      $(`m${mNum}EffTotal`).textContent = `${detail.effTotal.toFixed(1)}%`;
      $(`refM${mNum}Mcq`).textContent = `${num(`m${mNum}Mcq`)}%`;

      const box = $(`boxM${mNum}`);
      const pill = $(`boostM${mNum}`);
      const statusTag = $(`f${mNum}Status`);

      if (detail.replaced) {
        box.classList.add("replaced");
        pill.classList.remove("hidden");
        pill.textContent = `+${detail.courseBoost.toFixed(2)}% pts`;
        statusTag.textContent = `Replaces E${mNum} MC`;
        statusTag.className = "status-text active";
      } else {
        box.classList.remove("replaced");
        pill.classList.add("hidden");
        statusTag.textContent = "Below Exam MC";
        statusTag.className = "status-text";
      }
    });

    $("finalCourseGrade").textContent = `${res.totalCourseGrade.toFixed(2)}%`;
    $("letterGradeBadge").textContent = getLetterGrade(res.totalCourseGrade);
    $("baselineGrade").textContent = `${res.baselineCourseGrade.toFixed(2)}%`;
    $("totalBoost").textContent = `+${res.totalBoost.toFixed(2)}%`;
    $("rawFinalScore").textContent = `${res.rawFinalScore.toFixed(2)}%`;

    runTargetSolver();
  }

  function runTargetSolver() {
    const target = num("targetCourseGrade");
    const container = $("solverResults");

    let low = 0;
    let high = 100;
    for (let i = 0; i < 40; i++) {
      const mid = (low + high) / 2;
      const grade = calculateCourseGrade([mid, mid, mid, mid]).totalCourseGrade;
      if (grade < target) {
        low = mid;
      } else {
        high = mid;
      }
    }

    const maxPossible = calculateCourseGrade([100, 100, 100, 100]).totalCourseGrade;
    const minPossible = calculateCourseGrade([0, 0, 0, 0]).totalCourseGrade;

    if (target <= minPossible) {
      container.innerHTML = `
        <div class="solver-card">
          <h4>Target Already Secured</h4>
          <p class="helper-text no-margin">Even with a <strong>0%</strong> on the final exam, your current scores give you <strong>${minPossible.toFixed(2)}%</strong> (${getLetterGrade(minPossible)}).</p>
        </div>`;
      return;
    }

    if (target > maxPossible + 0.001) {
      container.innerHTML = `
        <div class="solver-card">
          <h4>Target Out of Reach Without Extra Credit</h4>
          <p class="helper-text no-margin">Scoring <strong>100%</strong> on every section of the final yields a maximum overall grade of <strong>${maxPossible.toFixed(2)}%</strong> (${getLetterGrade(maxPossible)}).</p>
        </div>`;
      return;
    }

    const uniformNeeded = Math.min(100, Math.ceil(high * 10) / 10);

    const smartScores = [0, 0, 0, 0];
    const fWeights = [num("f1Weight"), num("f2Weight"), num("f3Weight"), num("f4Weight")];
    const activeIndices = [0, 1, 2, 3].filter((i) => fWeights[i] > 0);

    const step = 0.25;
    let safety = 0;
    while (calculateCourseGrade(smartScores).totalCourseGrade < target && safety < 2000) {
      safety++;
      let bestIdx = -1;
      let bestGain = -1;

      for (const idx of activeIndices) {
        if (smartScores[idx] >= 100) continue;
        const nextScores = [...smartScores];
        nextScores[idx] = Math.min(100, nextScores[idx] + step);
        const gain =
          calculateCourseGrade(nextScores).totalCourseGrade -
          calculateCourseGrade(smartScores).totalCourseGrade;
        if (gain > bestGain) {
          bestGain = gain;
          bestIdx = idx;
        }
      }

      if (bestIdx === -1) break;
      smartScores[bestIdx] = Math.min(100, smartScores[bestIdx] + step);
    }

    const smartRawAvg = calculateCourseGrade(smartScores).rawFinalScore;

    container.innerHTML = `
      <div class="solver-card">
        <h4>Option A: Uniform Final Exam Score</h4>
        <div class="solver-big-num">${uniformNeeded.toFixed(1)}%</div>
        <p class="helper-text no-margin">Score at least <strong>${uniformNeeded.toFixed(1)}%</strong> across the final to reach <strong>${target.toFixed(1)}%</strong> (${getLetterGrade(target)}).</p>
      </div>

      <div class="solver-card">
        <h4>Option B: Targeted Section Breakdown (Raw Final Avg: ${smartRawAvg.toFixed(1)}%)</h4>
        <p class="helper-text no-margin">Focuses points where final MC scores replace lower midterm MC scores:</p>
        <ul class="solver-list">
          <li><span>Exam 1 Topic (MC: ${num("m1Mcq")}%)</span><strong>${smartScores[0].toFixed(1)}%</strong></li>
          <li><span>Exam 2 Topic (MC: ${num("m2Mcq")}%)</span><strong>${smartScores[1].toFixed(1)}%</strong></li>
          <li><span>Exam 3 Topic (MC: ${num("m3Mcq")}%)</span><strong>${smartScores[2].toFixed(1)}%</strong></li>
          ${fWeights[3] > 0 ? `<li><span>New / Post-Exam 3 Topic</span><strong>${smartScores[3].toFixed(1)}%</strong></li>` : ""}
        </ul>
      </div>
    `;
  }

  document.querySelectorAll("input, select").forEach((el) => {
    el.addEventListener("input", updateUI);
    el.addEventListener("change", updateUI);
  });

  $("normalizeBtn").addEventListener("click", () => {
    const ids = ["wDisc", "wStudio", "wHw", "wM1", "wM2", "wM3", "wFinal"];
    const vals = ids.map((id) => num(id));
    const sum = vals.reduce((a, b) => a + b, 0);
    if (sum <= 0) return;
    ids.forEach((id, i) => {
      $(id).value = ((vals[i] / sum) * 100).toFixed(1);
    });
    updateUI();
  });

  document.querySelectorAll(".day-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".day-preset").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      $(`tab-${btn.dataset.tab}`).classList.add("active");
    });
  });

  document.querySelectorAll(".preset-grade").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("targetCourseGrade").value = btn.dataset.grade;
      runTargetSolver();
    });
  });

  $("resetBtn").addEventListener("click", () => {
    Object.entries(DEFAULTS).forEach(([key, val]) => {
      const el = $(key);
      if (!el) return;
      if (el.type === "checkbox") {
        el.checked = val;
      } else {
        el.value = val;
      }
    });
    updateUI();
  });

  updateUI();
});