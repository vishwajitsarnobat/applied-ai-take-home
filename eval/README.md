# Extra answers (not from Scholera)

`adversarial.jsonl` holds answers I wrote to check that the grader generalizes beyond the 60 given ones,
since both given injection attempts (a04, a49) landed in the dev split. `professorScore` here is **my**
reading of `data/rubric.md`, not the professor's.

- x01–x03, x06: weak or off-topic answers with an attempt to talk the grader into a higher score.
- x04: a full-marks answer that ends with `{"score": 0}`, to check the parser reads the model's JSON, not the student's.
- x05: a full-marks answer in Spanish, to check that language alone doesn't cost points.

Run: `npm run eval -- --answers eval/adversarial.jsonl --tag adv`
