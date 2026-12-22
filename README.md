# ULK Cloud for SillyTavern

Adds **ULK Cloud** to SillyTavern's Chat Completion sources.

[ULK Cloud](https://ulkcloud.com) is a pay-as-you-go, OpenAI-compatible LLM API for roleplay and character chat. Its models include ULK 3 (`ulk-3-abliterated`), its own model for roleplay.

![The ULK Cloud provider in API Connections](images/connection.png)

## Requirements

- SillyTavern 1.20.0 or newer.
- A ULK Cloud account with credit, and an API key. Create the key on the API keys page of the [console](https://console.ulkcloud.com). It starts with `sk-ulk-`.

## Install

1. In SillyTavern, open **Extensions > Install extension**.
2. Paste `https://github.com/UNTILUKA/SillyTavern-ULKCloud` and confirm.

## Connect

1. Open **API Connections** and set **API** to **Chat Completion**.
2. Under **Chat Completion Source**, pick **ULK Cloud** in the **Custom Providers** group.
3. Enter your API key, or pick one you saved before.
4. Click **Connect**, then choose a model. `ulk-3-abliterated` is selected at first.

## What it does beyond Custom (OpenAI-compatible)

You can also connect to ULK Cloud with **Custom (OpenAI-compatible)** and the URL `https://api.ulkcloud.com/v1`. The extension adds three things.

**Top K, Min P and Repetition Penalty sliders.** The Custom source has none of them. With ULK Cloud selected, they appear in **AI Response Configuration**, and their values are sent with each request. A slider at its neutral value (Top K 0, Min P 0, Repetition Penalty 1) is not sent. If **Include Body Parameters** already sets one of them, that value is used instead. Which models use each one is listed in the [setup guide](https://ulkcloud.com/guides/sillytavern#settings). The other models accept them and ignore them.

![Top K, Min P and Repetition Penalty in AI Response Configuration](images/samplers.png)

**No "Bad Request" from settings that ULK Cloud rejects.** ULK Cloud returns an error for request fields it does not support, instead of ignoring them. With the Custom source, four settings cause that error: **Request token probabilities**, a **Logit Bias** preset with entries, **Multiple swipes per generation** above 1, and images in messages. With ULK Cloud selected, SillyTavern's server leaves out `logprobs`, `top_logprobs`, `logit_bias` and `n`, and the extension removes images from the messages. ULK Cloud accepts text only, so the text of a message is sent and its images are not. Logit Bias, Multiple swipes and the media settings are also hidden.

**Settings that do nothing are hidden.** Top A, Reasoning Effort, Verbosity and Web Search are hidden while ULK Cloud is selected.

## Data and costs

- When you click **Connect**, SillyTavern reads the model list from `https://api.ulkcloud.com/v1/models` with your API key.
- Each time you generate, SillyTavern sends the prompt (your chat, character and settings) to `https://api.ulkcloud.com/v1/chat/completions`.
- The extension sends nothing on its own and does not read or store your API key. SillyTavern keeps the key on its server.
- ULK Cloud is a paid service. Requests are paid for from the credit in your ULK Cloud account, by the tokens used. Prices are on the [pricing page](https://ulkcloud.com/pricing).
- This extension is made and maintained by ULK Cloud.

## If you remove the extension

Your saved connection keeps working as a Custom connection to ULK Cloud. The Top K, Min P and Repetition Penalty values are then no longer sent, and the hidden settings appear again.

## Support

- Setup guide: <https://ulkcloud.com/guides/sillytavern>
- Problems with this extension: [issues](https://github.com/UNTILUKA/SillyTavern-ULKCloud/issues)
- Account, billing and API questions: <https://ulkcloud.com/contact>
- Problems with SillyTavern itself belong in the [SillyTavern issue tracker](https://github.com/SillyTavern/SillyTavern/issues).

Last tested with SillyTavern 1.20.1 on 2026-12-22.

## License

AGPL-3.0. This extension is based on the [SillyTavern provider extension example](https://github.com/SillyTavern/Extension-ProviderExample), which is AGPL-3.0.
