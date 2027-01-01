# PulmoAI Vision Research Notes

This folder records the training notebooks and staged research artifacts used to
build the PulmoAI chest X-ray (CXR) vision inference service. Notebooks are
reference artifacts only; they are **never imported at runtime**.

## Source staging

Four `.ipynb` files were found directly in `~/Downloads` (not inside a zip
archive) and copied verbatim into [`research/notebooks/`](notebooks/):

| Notebook | Category | Task |
| --- | --- | --- |
| `FYP_Infectious_CXR_Classification.ipynb` | `infectious` | 4-class softmax classification |
| `FYP_Obstructive_Training.ipynb` | `obstructive` | 2-class softmax classification (Emphysema vs Normal) |
| `Restrictive_MultiClass_DenseNet201.ipynb` | `restrictive` | 4-class softmax classification |
| `Vascular_Training_CheXpert.ipynb` | `vascular` | 14-finding multi-label sigmoid classification |

`research/archives/` is reserved for staged checkpoints and is gitignored.
Neither `fyp_outputs.zip` nor any `.pt` / `.pth` checkpoint was present in
`~/Downloads`, or in the sibling PulmoAI repositories/home search paths, when
this integration was written. The manifests therefore start with
`status: "weights_missing"` until checkpoints are supplied.

## Notebook extraction summary

All four notebooks use ImageNet normalization:

- `mean = [0.485, 0.456, 0.406]`
- `std = [0.229, 0.224, 0.225]`
- `img_size = 224`

### Infectious — `FYP_Infectious_CXR_Classification.ipynb`

- **Classes (sorted folder order):** `["COVID", "Lung_Opacity", "Normal", "Viral Pneumonia"]`
- **Task:** 4-class softmax (`CrossEntropyLoss`).
- **Models (`timm` unless noted):**
  - `resnet50`
  - `densenet121`
  - `efficientnet_b0`
  - `densenet201`
  - `hybrid_densenet201_vit` — custom `HybridDenseViT` wrapper
    (DenseNet201 backbone with `num_classes=0, global_pool=""`, `Conv2d(1920, 256, 1)`,
    CLS token + learned positional embedding, 2-layer TransformerEncoder, LayerNorm,
    linear head).
- **Training seeds:** `[0, 1, 2]` per model.
- **Preprocessing (exact `eval_tfm`):** PIL RGB image →
  `transforms.Resize((224, 224))` → `ToTensor()` → `Normalize(mean, std)`.
  No CLAHE.
- **Grad-CAM target layers (`target_layer`):**
  - `resnet50` → `layer4`
  - `densenet121` → `features.norm5`
  - `efficientnet_b0` → `bn2`
  - `densenet201` → `features.norm5`
  - `hybrid_densenet201_vit` → `backbone.features.norm5`
- **Expected checkpoints:** `fyp_outputs/{model}_s{seed}.pt` for each of the
  5 models × 3 seeds (15 raw state dicts). The notebook creates
  `fyp_outputs.zip` from this folder.

### Obstructive — `FYP_Obstructive_Training.ipynb`

- **Classes (checkpoint/order):** `["Normal", "Emphysema"]`
- **Task:** 2-class softmax (trained with `BCEWithLogitsLoss` on one-hot targets,
  evaluated with `softmax(logits)[:, 1]`).
- **Model:** fresh torchvision `densenet201` (`weights=None` at inference) with
  `classifier = Linear(1920, 2)`.
- **Training seeds:** `[42, 123, 2024]`.
- **Preprocessing:** grayscale → resize to `224×224` (`INTER_AREA`) →
  `CLAHE(clipLimit=2.0, tileGridSize=(8, 8))` → uint8/255 → repeat 3 channels →
  ImageNet normalization.
- **Grad-CAM target layer:** last DenseNet feature map (`features.norm5`).
- **Expected checkpoints:**
  - `obstructive_densenet201_seed{42,123,2024}.pth` — payload dict with
    `state_dict`, `classes`, `category`, `seed`, `img_size`, `mean`, `std`,
    `val_auroc`.
  - `obstructive_specialist_best.pth` — copy of the best validation seed
    (derived artifact, not double-counted in the ensemble).

### Restrictive — `Restrictive_MultiClass_DenseNet201.ipynb`

- **Classes (dict insertion order):** `["Normal", "COVID", "Fibrosis", "Pneumonia"]`
  (Tuberculosis is intentionally excluded).
- **Task:** 4-class softmax.
- **Model:** custom `DenseNet201Multi` wrapper around torchvision `densenet201`
  (`features` + `classifier = Linear(1920, 4)`, optional `return_features=True`).
- **Training seeds:** `[0, 1, 2]`.
- **Preprocessing:** grayscale → resize `224×224` (`INTER_AREA`) →
  `CLAHE(clipLimit=2.0, tileGridSize=(8, 8))` → uint8/255 → repeat 3 channels →
  ImageNet normalization.
- **Grad-CAM target layer:** `model.features` output (last DenseNet feature map,
  `features.norm5` pre-ReLU).
- **Expected checkpoints:**
  - `densenet201_restrictive_multiclass_seed{0,1,2}.pt` — raw state dicts.
  - `restrictive_multiclass_specialist_densenet201.pt` — payload dict with
    `state_dict`, `architecture`, `classes`, `img_size`, preprocessing notes,
    seed and test metrics (derived artifact, not double-counted).

### Vascular — `Vascular_Training_CheXpert.ipynb`

- **Classes/labels (14 findings, exact order):**
  `["No Finding", "Enlarged Cardiomediastinum", "Cardiomegaly", "Lung Opacity", "Lung Lesion", "Edema", "Consolidation", "Pneumonia", "Atelectasis", "Pneumothorax", "Pleural Effusion", "Pleural Other", "Fracture", "Support Devices"]`
- **Task:** multi-label sigmoid (`BCEWithLogitsLoss`), per-finding thresholds
  selected on validation.
- **Model:** torchvision `densenet201` (`weights=None` at inference) with
  `classifier = Linear(1920, 14)`.
- **Training seeds:** `[42, 123, 2024]`.
- **Preprocessing:** grayscale → resize `224×224` (`INTER_AREA`) →
  `CLAHE(clipLimit=2.0, tileGridSize=(8, 8))` → uint8/255 → repeat 3 channels →
  ImageNet normalization.
- **Grad-CAM target layer:** not defined by the notebook's code. The manifest
  uses the canonical DenseNet201 last feature map `features.norm5` so Grad-CAM
  remains available consistently; this is documented in the manifest metadata.
- **Expected checkpoints:**
  - `best_seed{42,123,2024}.pth` — raw state dicts.
  - `final_model.pth` — payload dict with `model_state_dict`, `labels`,
    `thresholds` (derived artifact; thresholds are read into the manifest when
    staged).

## Staging and exporting weights (never committed)

`research/archives/` is the only staging area. It is gitignored in this repo
(along with `*.pt` and `*.pth`); the inference service also ignores
`models/*/weights/` and excludes all checkpoints in `.dockerignore`.

```bash
cd pulmo-ai-inference
# 1. Copy loose .pt/.pth files and expected members of fyp_outputs.zip (~/Downloads).
.venv/bin/python scripts/stage_archives.py --source ~/Downloads
# 2. Strictly validate the staged archives and write manifests/weights.
.venv/bin/python scripts/export_models.py \
  --source ../pulmo-ai/research/archives
```

Step 1 only copies the expected notebook filenames and extracts zip members by
basename into `pulmo-ai/research/archives/`, so archive paths cannot escape the
staging directory. It exits non-zero when required files are still missing.
Step 2 builds every architecture with `pretrained=False` / `weights=None`,
checks state-dict keys and shapes, verifies embedded class names and metadata,
copies validated checkpoints into `pulmo-ai-inference/models/<category>/weights/`,
writes `models/<category>/manifest.json` with SHA-256 checksums, and exits
non-zero naming the notebook/category for any missing or mismatched file.

Keep `PULMO_ALLOW_MISSING_WEIGHTS=false` for real deployments. With the current
placeholder manifests the inference service fails fast at startup; if an
operator explicitly starts it with `PULMO_ALLOW_MISSING_WEIGHTS=true` for
diagnostics, `/health` reports `weights_missing` and `/predict/{category}`
returns `503` until real checkpoints are exported.

## Runtime contract

- `pulmo-ai-inference` never imports `.ipynb` files.
- All model constructors use `pretrained=False` / `weights=None`; no Hugging
  Face Hub or torchvision download occurs at runtime.
- Multi-seed checkpoints are averaged: softmax probability averaging for
  multi-class categories, sigmoid probability averaging for Vascular.
- All predictions are **research and decision-support only**, not a diagnosis,
  and require physician review.
