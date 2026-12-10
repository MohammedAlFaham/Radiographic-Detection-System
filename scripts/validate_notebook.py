from __future__ import annotations

import ast
import json
from pathlib import Path

NOTEBOOK = Path(__file__).resolve().parents[1] / "notebooks" / "NeuroForge_Custom_Xray_Classifier.ipynb"
EXPECTED = ["Normal", "Pneumonia", "Tuberculosis", "COVID-19"]


def main() -> None:
    data = json.loads(NOTEBOOK.read_text(encoding="utf-8"))
    cells = data.get("cells")
    if not isinstance(cells, list):
        raise SystemExit("Notebook has no cells list.")

    code_count = 0
    for index, cell in enumerate(cells):
        if cell.get("cell_type") != "code":
            continue
        code_count += 1
        source = "".join(cell.get("source", []))
        # IPython magics are executed by Colab/Kaggle, not parsed by Python's AST.
        python_lines = [line for line in source.splitlines() if not line.lstrip().startswith(("%", "!"))]
        ast.parse("\n".join(python_lines), filename=f"notebook-cell-{index}")

    whole_text = "\n".join("".join(cell.get("source", [])) for cell in cells)
    required_fragments = [
        "StratifiedGroupKFold",
        "patient_group",
        "train_df",
        "val_df",
        "test_df",
        "manual_reviewed",
        "manual_keep",
        "WeightedRandomSampler",
        "CrossEntropyLoss",
        "PATIENCE",
        "best_model.pt",
        "held_out_test_set",
        "Academic/Non-Commercial Use",
        "CC BY 4.0",
    ]
    missing = [fragment for fragment in required_fragments if fragment not in whole_text]
    if missing:
        raise SystemExit(f"Notebook is missing required fragments: {missing}")
    for label in EXPECTED:
        if label not in whole_text:
            raise SystemExit(f"Notebook is missing required class label: {label}")

    if any(cell.get("outputs") for cell in cells if cell.get("cell_type") == "code"):
        raise SystemExit("Notebook contains precomputed output. Clear outputs before sharing.")

    print(f"Notebook valid: {code_count} Python code cells parsed; required training/evaluation sections found.")


if __name__ == "__main__":
    main()
