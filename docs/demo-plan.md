# SwarmFinance three-minute demo

Vadim presents in English. Record the audience window and voice together. Add the webcam in editing. [Demo Studio](../frontend/demo/) plays **all eight sections, 00:00–03:00**. The [English teleprompter track](demo/teleprompter.srt) covers all eight sections.

## Rehearse locally

[Original](http://127.0.0.1:5178/) uses the full 430-word script. [Natural pace](http://127.0.0.1:5178/?slow) uses a separate [323-word script](demo/teleprompter-slow.srt) at about 108 words per minute. Both versions use the same three-minute visuals. Add `&slow` to any section link for the conversational script.

1. With frontend dependencies installed, run `npm run demo` from `frontend` and open [Demo Studio](http://127.0.0.1:5178/). [Review only the opening](http://127.0.0.1:5178/?intro) to stop playback at 00:17. The opening uses the December 3–4 case below and the product's Chat components with no account, Django server or provider calls.
2. Press Space to play or pause. Select **03** and press Space for the SOL case at 00:52. Drag the slider or select a sentence marker to review a moment. R resets playback. The left and right arrows select available sections. The clock stops at the last available frame.
3. Choose **Open audience window**. Press F there for full screen. Capture only that window at 16:9. The studio keeps the teleprompter, approximate word highlighting, timing and controls private. Use **3s** for a private countdown from the start. The studio does not record audio or video.

[Review the agent animation](http://127.0.0.1:5178/?agents) from 00:17. Reset and replay return to the start of this block. The tablet shows an explanatory diagram, with no live requests. The market chart uses the CoinGecko coin ID. Pool lookup uses the Solana mint (WSOL for SOL). Liquidity and swap counts describe one selected pool.

[Review the SOL chat](http://127.0.0.1:5178/?case) from 00:52. The cursor moves to Charts at the end. The click belongs to the next scene.

[Review Charts](http://127.0.0.1:5178/?charts) from 01:27. [ChartStory](../frontend/demo/ChartStory.tsx) generates deterministic illustrative prices locally. The SOL and BONK curves, alert and report simulate a workflow. No stored user data, feed or model calls are involved. The linked December 4 article was published at 17:34 EST (22:34 UTC). The simulated 22:45–23:00 UTC drop is fictional. Do not treat it as historical CoinGecko data or evidence of causation. The app periodically checks prices and can investigate qualifying moves when enabled.

[Review the follow-up](http://127.0.0.1:5178/?followup) from 02:03. The scripted answer compares publication at 22:34 UTC with the example drop at 22:45 UTC. No new search runs.

[Review the proposed tiers](http://127.0.0.1:5178/?plans) from 02:19. The comparison is a presentation graphic. Pricing, allowances and billing periods remain undecided. The MVP has no checkout.

[Review Swarm Control](http://127.0.0.1:5178/?ecosystem) from 02:32. The silent Demo Day insert combines the pitch (source 00:10–00:13.5) and prize (01:17.8–01:20.3). Both clips follow the rehearsal clock. The $500 prize was for Swarm Control at Demo Day in Warsaw. Keep the SwarmFinance integration explicitly planned.

## Add a section

Keep playback frontend-only. [Chat](../frontend/demo/ChatQuestion.tsx) and [Team](../frontend/demo/Team.tsx) share a [scripted thread](../frontend/demo/solCase.ts). The clock drives the product's queued, researching, synthesizing and answered states. The demo build replaces the polling hook with a [local adapter](../frontend/demo/replayAttempt.ts). Send never creates a chat, calls a model or runs a web search. Keep future capabilities out of product walkthroughs.

Register each section by ID in [Stage.tsx](../frontend/demo/Stage.tsx). Put the backdrop and captions in `Presentation`. Use `Display` for the product UI and its cursor. Set `Display` to `null` only for sections without product UI, such as the closing QR frame. Mark the matching entry ready in [timeline.ts](../frontend/demo/timeline.ts). Playback ends at the first unfinished section.

Use elapsed section time for animation and the SRT for narration. [Pointer](../frontend/demo/Motion.tsx) paths and clicks use 1260 × 900 coordinates inside the tablet or 1920 × 1080 on the presentation stage.

From `frontend`, run `npm run build:demo` for the separate `demo/dist/` build and `npm run test:demo` for browser checks. Tests use Edge on Windows and Playwright Chromium elsewhere. Update the preview boundary checks when enabling the next section. The main product build remains separate.

## Stage and recording

The studio reserves a quarter of the desktop workspace for the presenter. The 16:9 preview scales to the remaining space. Use the synchronized audience-only window for the 1920 × 1080 recording.

Keep the same [3D tablet](../frontend/demo/Tablet.tsx) around every product screen. It enters with Chat at 00:05, turns toward the viewer and holds its position across sections. The shared stage controls the device using absolute demo time. Replace only the display contents when switching between Chat, Charts and Profile.

| Far left · private | Center · audience | Right · audience |
| --- | --- | --- |
| Remaining time, scene number, current sentence, next sentence in gray, next click cue | One headline, one supporting line or two figures, small SwarmFinance brand | Recorded product UI, automatic cursor, source labels, visible replay date |

Use the app’s navy background, mint highlights, white copy, coral losses and amber uncertainty. Set the prompter at 30–34 px and headlines at 38–46 px at the design size. Reserve the lower left of the text column for the webcam overlay. Hide the webcam during the closing frame.

Glide to each target in 450–700 ms, pause, then pulse two mint rings for 400 ms. Keep the pointer clear of results. Zoom the relevant UI region without stretching it. Hide the system pointer during playback to avoid a second cursor.

## Run of show

Start the 180-second clock after a private countdown. Each time below is elapsed from the first recorded frame. The first five scenes introduce the team and explore token research. The last three cover the business, Swarm Control and how to find the project.

| Time | Public headline | Screen and cursor |
| --- | --- | --- |
| 00:00–00:17 | Meet SwarmFinance | Introduce Vadim alongside the December 3–4 SOL decline and CoinGecko attribution. At 00:05 the cursor opens Chat in the tablet. Show the AI team and its focus on Solana and memecoins. At 00:11.5 reveal Long Tail Hackathon and CoinGecko × Superteam. |
| 00:17–00:52 | How the AI team works | Trace SOL, BONK and WIF through the CoinGecko API to prices, volume and pool data. At 00:32 show two parallel chat agents. At 00:43 isolate chart monitoring. At 00:48 merge the two chat reports into the Coordinator’s answer. |
| 00:52–01:27 | Why did SOL fall? | Enter the dated question, send at 01:03 and show the plan, parallel research and both reports. Hold the sourced answer from 01:19. At 01:23.5 introduce news on price charts while the answer remains visible. |
| 01:27–02:03 | News on the chart | Open Charts, switch from BONK to SOL and draw the illustrative curve. At 01:44 click the marker and compare the news timestamp with the simulated move. Hold the source and uncertainty note. |
| 02:03–02:19 | Ask about the move | Scroll to Private event chat. Send the timing question at 02:08 and show why an 11-minute gap cannot establish causation. |
| 02:19–02:32 | Planned tiers · Free and Pro | Show both proposed tiers. Highlight Free for charts and limited research, then Pro for more research and ongoing investigations at 02:26. |
| 02:32–02:48 | Where SwarmFinance goes next | Play the pitch for 3.5 seconds and the award for 2.5 seconds. At 02:38 reveal the ecosystem diagram, then introduce the four crypto research agents. |
| 02:48–03:00 | Thanks for watching! | At 02:48 replace the entire audience frame with the closing PNG. Keep both QR codes still and unobstructed until 03:00. No scrolling, overlays, webcam or early fade. |

## English teleprompter

430 spoken words. The [timed track](demo/teleprompter.srt) contains only the narration. Use its cue times for the prompter and verify the pace against the voice recording before export. Speak “SOL” as “Sol” and “WIF” as “wif”.

### 00:00 · Meet SwarmFinance

Hi, I’m Vadim. I’m twelve years old. I’m building SwarmFinance, your AI research team. It helps you understand why Solana and its memecoins go up or down. I built SwarmFinance for the CoinGecko and Superteam Long Tail Hackathon.

### 00:17 · How the AI team works

We specialize in Solana tokens, including memecoins like BONK and WIF. We use the CoinGecko API to get price history and trading volume. For each token, we also check liquidity and swaps in one Solana pool. Ask a question, and two AI agents get to work at the same time. The Researcher checks the news while the Market Analyst studies the price and volume. In Charts, the Price Movement Analyst investigates sudden moves in listed tokens. Back in chat, the Coordinator combines both reports into one answer.

### 00:52 · Why did SOL fall?

Remember that sixteen percent drop in Solana? Let’s find out what happened. I’ll ask why SOL fell on December fourth and have the team check the news. I hit send. The Coordinator splits the work between two agents. One agent checks CoinGecko. The other searches the news. They find a fourfold jump in trading volume and warnings about wallet security. The Coordinator puts it together. Fear may have fueled the sell-off. No hack was confirmed. Now let’s see how crypto news appears on price charts.

### 01:27 · News on the chart

I can switch between SOL, BONK and WIF. Let’s open Solana. The app uses CoinGecko for price history. Let’s look at this example. With monitoring on, a sharp price move can trigger a news search. When the report is ready, I can click this marker. Here, the agent found a story about wallet security published before the drop. I can open the original article. Timing alone doesn’t prove what caused the move. Now I have the chart, the news and the analysis in one place.

### 02:03 · Ask about the move

I can ask right here. How soon after the news did SOL fall? Eleven minutes later. That’s a clue, but it doesn’t prove the cause. News moves fast. Checking the facts helps me weigh the risk before I act.

### 02:19 · Planned tiers · Free and Pro

I’m planning two tiers. With Free, you can view charts and ask a limited number of research questions. A paid Pro subscription adds more questions and ongoing investigations into sudden price moves.

### 02:32 · Where SwarmFinance goes next

I pitched my startup, Swarm Control, at Demo Day in Warsaw and won $500. Swarm Control brings specialized AI teams together in one place. After the hackathon, I plan to add SwarmFinance as its crypto research team.

### 02:48 · Thanks for watching!

I recorded the whole build live. All the videos are on X. Please share your feedback. I love building, and I’m ready to collaborate. Thanks for watching!

## Closing frame · 02:48–03:00

[Review the closing scene](http://127.0.0.1:5178/?closing) from 02:48. Keep the request for feedback, media support and collaboration visible. Use [the full 1920 × 1080 frame](demo/closing-frame.png) for all 12 seconds. Keep the white margins around both codes. In the published video description, include the two direct links so viewers watching on phones can tap them.

| Position | Label | Destination | Asset |
| --- | --- | --- | --- |
| Left | Open SwarmFinance | [Live app](https://kingofpterodactyls.pythonanywhere.com/) | [App QR](demo/app-qr.png) |
| Right | Watch the build on X | [@pterod4ctyl](https://x.com/pterod4ctyl) | [X QR](demo/x-qr.png) |

The app link opens the hosted product. Anyone can register, sign in and try the agents within the [shared demo budget](deployment.md#hosted-research-access). The QR codes are ordinary HTTPS links and never initiate wallet pairing.

## Evidence and rehearsal

The opening and third section reconstruct the December 3–4, 2026 sell-off. The dialogue is scripted for the frontend. The public evidence below supports the scenario.

- [CoinGecko SOL history](https://www.coingecko.com/en/coins/solana/historical_data) lists daily closes of $68.79 and $57.54, down 16.35%. Its volume figures rose from $2.346 billion to $9.389 billion, about fourfold.
- The [December 2 US statement](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/article/4662453/joint-statement-from-oncd-nsa-and-cisa-on-recent-advances-in-cryptographic-and/) discussed cryptography research. The [Solana Foundation’s December 3 update](https://solana.com/news/solana-is-going-post-quantum) addressed post-quantum upgrades and said known attacks posed no current risk to assets.
- [December 4 market coverage](https://www.nasdaq.com/articles/crypto-market-today-dec-4-bitcoin-crashes-below-50000-first-time-2024-quantum-fears-deepen) identified security fears alongside other selling pressure. The Coordinator presents this as a possible contributor. These sources establish neither a Solana breach nor a single cause for the decline.

1. **Keep the dates visible.** Daily closes cannot establish an intraday trigger. Keep synthetic prices separate from historical figures. Never attribute the example values to CoinGecko. Keep the old December 14–15 reports separate from the December 3–4 case.
2. **Show implemented behavior.** Use the product components and saved results. Keep dates, timestamps and [CoinGecko attribution](https://brand.coingecko.com/resources/attribution-guide) visible next to the figures. Avoid generic demo badges. Keep private chats, account details, wallet addresses and credentials out of the replay. Chart data refreshes periodically. The demonstration illustrates the optional investigation flow. Paid automatic investigations are off on the hosted demo.
3. **Run one clock.** Start after a three-second countdown. Space pauses or resumes, arrows seek by scene, R resets and F expands the audience frame. Pause all tracks if playback stalls. Rehearse twice and adjust the lines before speeding up speech.
4. **Verify the export.** Render exactly 5,400 frames at 30 fps. Keep the last 360 frames static. Scan both codes from the compressed video on a phone and check them while signed out. Keep an offline copy for presentation.
