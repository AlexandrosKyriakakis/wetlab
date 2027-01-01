# Local question matching

The guide matches a visitor’s question to one entry in a fixed, reviewed question bank. Alternate phrasings in `aliases.mjs` are linked to a specific question already in that bank. If the owner removes that question, its aliases are retired too. The viewer supplies the explanation for that entry using the selected exhibit and current run. The matcher cannot generate free text, operate equipment or contact a remote service. An unfamiliar or ambiguous question can return no match.

After exact matching, the helper embeds each question with [BAAI BGE Base English v1.5](https://huggingface.co/BAAI/bge-base-en-v1.5). It compares normalized sentence vectors by cosine similarity, groups alternate questions for the same entry together and checks both the best score and its lead over competing entries. The score is a similarity measure. It has no probability interpretation. Only the registered question text goes into the persistent in-memory index. Visitor questions are processed in the local Python helper without a question log.

An additional scope check declines many requests outside the exhibit. The reviewed answer bank bounds what the visitor can receive. The scope check alone is not a general-purpose safety system.

## Run locally

The default install matches questions by word. The optional encoder needs its own Python environment and a locally cached model. No extra service, API key or remote model is required. English questions work best.

To recreate this environment on an Apple silicon Mac with the same packages already cached, run these commands from the project root.

```sh
uv venv --python 3.12 .venv-companion
uv pip install --offline --python .venv-companion/bin/python -r server/semantic/requirements.txt
LAB_REQUIRE_ML=1 node --test tests/semantic.test.mjs
node server/semantic/bench.mjs
node server/semantic/bench.mjs --guide
```

The Python helper reads the standard Hugging Face cache at `~/.cache/huggingface/hub/models--BAAI--bge-base-en-v1.5` or the location under `HF_HOME`. The tested snapshot was `a5beb1e3e68b9ab74eb54cfd186867f64f240e1a`. The model card identifies the license as MIT. Weights remain in the local cache.

- Set `LAB_BGE_PATH` to an existing snapshot directory containing `model.safetensors`, `config.json` and `tokenizer.json` to use an alternate local path.
- Set `LAB_SEMANTIC_PYTHON` to the absolute path of a compatible Python interpreter to use another virtual environment.
- Set `LAB_SEMANTIC=off` to test the simpler word-matching fallback. It also takes over when the model or interpreter is unavailable. Use one of the suggested questions if a paraphrase is missed.

## Checks

The encoder uses the first token of the final hidden state, normalized to unit length. Eight locally tested questions matched a separate Transformers 4.57.6 implementation using the same snapshot with cosine similarity above 0.999999. The comparison covered both padded batches and single questions.

The benchmark includes a separate, deliberately small fixture of 56 prompts and 60 test cases. On the development Mac, 39 of 41 paraphrases found the intended entry, two were declined, and all 19 unrelated or procedural questions were declined. No accepted response chose a different entry in that set. These checks apply only to the fixture. They cannot establish accuracy for all user questions. The script prints failures so a new model or threshold can be evaluated. It times embedding requests separately from exact matches and scope checks. Browser rendering and speech synthesis are outside the timing.


The `--guide` option exercises the live bank on a larger set of 264 development questions. The first run after tuning recognized 223 of 229 intended entries and declined all 35 unrelated or procedural prompts. The six remaining cases included three abstentions and three different routes. For example, “Where are the results?” led to the reading, while the test expected the API explanation. The guide does not know which interpretation the visitor intended. Some of these examples guided tuning. Use these results to spot regressions. Independent testing would require new questions.
