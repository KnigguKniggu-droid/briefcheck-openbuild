# Briefcheck

Briefcheck helps student teams review a draft against a submission checklist. It finds the passage that best matches each requirement, selects that passage in the draft, and flags weaker matches for a closer look.

[Open the demo](https://kniggukniggu-droid.github.io/briefcheck-openbuild/)

## Visual walkthrough

1. Select **Load example** to open the fictional TrailTag draft and its checklist. You can replace either text field with your own content.

   ![Briefcheck with the sample requirements and draft loaded](media/01-example.png)

2. Select **Find evidence**. The model matches the testing requirement to a sentence about twelve hand-labeled pictures. The draft provides no answer about offline use, so that requirement shows **Needs review**.

   ![Briefcheck evidence map with three possible matches and a weak offline-use match](media/02-evidence.png)

3. Select **Show in draft** to highlight the exact source passage. Review its surrounding sentences before deciding whether it satisfies the requirement.

   ![Briefcheck highlighting the test evidence inside the submission draft](media/source-selection.png)

4. Add evidence and run the review again. When the draft explicitly explains offline behavior, Briefcheck finds the new passage.

   ![Briefcheck reviewing a new draft that describes offline use](media/03-revision.png)

## How it works

Google AI Edge's MediaPipe Text Embedder runs the Universal Sentence Encoder in the browser. Briefcheck embeds each requirement and each draft sentence or short paragraph. It ranks passages using 85% cosine similarity and 15% overlap of non-common English words. A match score below 0.72 gets a **Needs review** flag. These weights and the threshold are prototype choices.

The browser fetches the MediaPipe library and model weights from jsDelivr and Google Cloud Storage. Inference uses WebAssembly and runs locally. Briefcheck has no API key or server that receives checklist text or draft text.

## Tests and limitations

Verified with Chrome and the live model. The walkthrough checks model and test evidence, a requirement the draft omits, and a rerun after editing. The source selection matched the displayed quote with keyboard activation on desktop and with a click at a 390-pixel viewport. The review test observed GET requests only. Scores can miss paraphrases or favor a passage that mentions a requirement without satisfying it. For example, the model can rank a future plan highly when the reviewer asks for a completed test. The prototype targets English. Its first load needs internet access.

## Run locally

Open a terminal in this folder and run:

```sh
python -m http.server 8000
```

Then open [localhost:8000](http://localhost:8000/). Use a current browser with WebAssembly support.

## Credits

- Kartikeya Lathi — solo entrant and project direction.
- Built during AI OpenBuild — interface, ranking logic, example and walkthrough. OpenAI Codex assisted with implementation, verification and documentation.
- Pre-existing components — [Google MediaPipe Text Embedder](https://developers.google.com/edge/mediapipe/solutions/text/text_embedder), [MediaPipe library (Apache-2.0)](https://github.com/google-ai-edge/mediapipe), and Google's pre-trained Universal Sentence Encoder.
- Stack — HTML, CSS, JavaScript, WebAssembly and GitHub Pages. The TrailTag example is fictional. No new training dataset was used.
