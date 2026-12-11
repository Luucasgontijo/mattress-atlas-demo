# Mattress Atlas analysis

Standard-library Python 3.9+. No packages to install.

```bash
# 1. Download and unzip the dataset from https://ai-exercise.goralewicz.app/
# 2. Build atlas.json and evidence.json at the repo root
python3 analysis/build.py path/to/casper-ai-answers-dataset .
# 3. Score the hand checks into validation.json
python3 analysis/score.py
# 4. Optional: independent subject pass with a local model (Ollama, qwen2.5:7b), then summarise it
python3 analysis/qwen_subjects.py path/to/casper-ai-answers-dataset analysis/qwen_subjects.jsonl
python3 analysis/qwen_summary.py
```

| File | Role |
|---|---|
| `textkit.py` | Reads the CSVs; cleans answer text (images, citation chips, link addresses, shopping cards); splits passages; collects the answers' own headings and bold labels. |
| `themes.py` | The 23 themes (name, plain definition, phrases), the brand list, brand websites. |
| `build.py` | Tags every kept answer once per theme, brand, cited site and Reddit thread; saves the passage behind each tag; writes `atlas.json` and `evidence.json`. |
| `sample.py`, `sample_brands.py` | Draw fixed-seed validation samples for reviewers (theme passages, asks, whole answers; brand mentions for the 20 brands named most). |
| `score.py` | Turns reviewer verdicts in `validation/` into `validation.json`. The reviewers for this capture were Claude agents given written instructions and no counts; a person can audit or replace any verdict file. |
| `qwen_subjects.py`, `qwen_summary.py` | Independent cross-check: a local model names each answer's subjects without the theme list; subjects no theme covers are listed. The n8n discovery run on the MacBook does the same chunk by chunk; the dashboard compares its phrases with the themes using the same short aliases (`SUBJECT_ALIASES` in `themes.py`). |

Counting rules: one answer counts once per theme, however often the theme appears. Brand charts use only questions that name no brand. An answer is "off topic" and set aside when its cleaned text has fewer than 5 mattress or sleep words.

Validation: round 1 samples were used to find and fix weak rules. Rounds 2 and 3 are fresh samples drawn after the fixes; each theme's reported precision comes from the latest sample drawn after its rule last changed. Recall comes from 30 answers a reviewer labelled from scratch (round 2 gold), which were never used for tuning.
