"""Replays the routed coach context against one chat model, one system prompt per condition.

Run through `train.sh --replay CHAT.gguf`, or directly with the same flags. For each case of the emitted
prompts file (`COACH_REPLAY_OUT=... npx jest ... utils/__tests__/coachReplayRouting.test.ts`) it asks the
chat model the case's message four ways: `today` (the full context), `none` (no app data), `gold` (the
labels the case needs) and `head` (the trained head's labels on the message's embedding, decided as
utils/coachContext/labels.ts decides them). Scoring is not automated: each reply sits beside its rubric.

`python3 -I replay.py --selftest [--prompts PATH]` checks the fitting, the decision and the follow-up rules
without a server; with --prompts it also checks that the fitting reproduces every case's gold fit.
"""

import argparse
import contextlib
import hashlib
import json
import math
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
APP = ROOT.parent
HEAD_DEFAULT = APP / "data" / "coachContextHead.json"
RULES_DEFAULT = APP / "data" / "rules" / "coach.json"
PROMPTS_FORMAT = "musclog-coach-replay"
RESULT_FORMAT = "musclog-coach-replay-result"
CONDITIONS = ("today", "none", "gold", "head")
FOLLOW_UP_MODES = ("carry", "twoTurns", "none")
CONTEXT_CHARS = 8000
NONE = "none"


def js_length(text):
    """JavaScript's string length: UTF-16 code units."""
    return len(text.encode("utf-16-le")) // 2


def text_length(parts):
    return sum(js_length(part) for part in parts) + max(0, len(parts) - 1)


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_atomic(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.write_text(text, encoding="utf-8")
    os.replace(temporary, path)


def threshold_for(rules, label):
    routing = rules["routing"]
    return routing["labelThresholdOverrides"].get(label, routing["labelThreshold"])


def decide_labels(scores, rules, labels):
    """utils/coachContext/labels.ts decideLabels: data labels first, none only when it alone passes."""
    passing = [label for label in labels if scores.get(label, 0.0) >= threshold_for(rules, label)]
    passing.sort(key=lambda label: -scores.get(label, 0.0))
    chosen = passing[: rules["routing"]["maxLabels"]]
    if chosen:
        return {"kind": "routed", "labels": chosen}
    if scores.get(NONE, 0.0) >= threshold_for(rules, NONE):
        return {"kind": NONE}
    return {"kind": "uncertain"}


def is_follow_up(message, rules):
    return len(message.strip().split()) <= rules["routing"]["followUpMaxWords"]


def carry_forward(current, previous, message, rules):
    if current["kind"] == "routed" or previous is None or previous["kind"] != "routed":
        return current
    if not is_follow_up(message, rules):
        return current
    return previous


def data_budget(context_chars, rules):
    budget = rules["budget"]
    room = context_chars * (1 - budget["historyShare"] - budget["replyShare"]) - budget["fixedPromptChars"]
    return max(budget["minDataChars"], math.floor(room))


def fit_blocks(blocks, budget, rules):
    """Python port of utils/coachContext/fitBlocks.ts fitContextBlocks. blocks: [{label, short, long}]."""
    rank = {label: index for index, label in enumerate(rules["priority"])}
    ordered = sorted(blocks, key=lambda block: rank.get(block["label"], -1))
    kept = [{"label": block["label"], "short": block["short"], "long": block["long"], "form": "long"} for block in ordered]
    dropped, shrunk = [], []

    def total():
        return text_length([entry[entry["form"]] for entry in kept])

    while total() > budget:
        lowest_long = next((entry for entry in reversed(kept) if entry["form"] == "long"), None)
        if lowest_long is not None:
            lowest_long["form"] = "short"
            if lowest_long["short"] != lowest_long["long"]:
                shrunk.append(lowest_long["label"])
            continue
        if not kept:
            break
        dropped.append(kept.pop()["label"])

    survivors = {entry["label"] for entry in kept}
    return {
        "text": "\n".join(entry[entry["form"]] for entry in kept),
        "shrunk": [label for label in shrunk if label in survivors],
        "dropped": dropped,
    }


def fitted_for(labels, case_blocks, budget, rules):
    blocks = [
        {"label": label, "short": case_blocks[label]["short"], "long": case_blocks[label]["long"]}
        for label in labels
        if label in case_blocks
    ]
    return fit_blocks(blocks, budget, rules)


def rebuild_prompt(parts, text):
    middle = f"\n{text}\n\n" if text else "\n\n"
    return parts["head"] + middle + parts["tail"]


def routed_prompt(case, labels, budget, rules):
    fitted = fitted_for(labels, case["blocks"], budget, rules)
    return rebuild_prompt(case["promptParts"], fitted["text"])


def head_scores(head, vector):
    if len(vector) != head["dimension"]:
        sys.exit(f"The embedding has {len(vector)} numbers and the head expects {head['dimension']}.")
    scores = {}
    for label, row, bias in zip(head["labels"], head["weights"], head["bias"]):
        z = sum(weight * value for weight, value in zip(row, vector)) + bias
        z = max(-700.0, min(700.0, z))
        scores[label] = 1.0 / (1.0 + math.exp(-z))
    return scores


def user_turns(case):
    return [turn["content"] for turn in case["history"] if turn["role"] == "user"] + [case["userMessage"]]


def embedding_texts(case, mode):
    turns = user_turns(case)
    if mode != "twoTurns":
        return turns
    return [turns[0]] + [f"{turns[index - 1]} {turns[index]}" for index in range(1, len(turns))]


def routing_for_case(case, vectors, head, rules, mode):
    """The head's decision for the case's message, following the earlier user turns for carry-forward."""
    labels = [label for label in head["labels"] if label != NONE]
    turns = user_turns(case)
    previous = None
    raw = final = scores = None
    for turn, text in zip(turns, embedding_texts(case, mode)):
        scores = head_scores(head, vectors[text])
        raw = decide_labels(scores, rules, labels)
        final = carry_forward(raw, previous, turn, rules) if mode == "carry" else raw
        previous = final
    gold = set(case["gold"]) | ({NONE} if case["goldNone"] else set())
    if final["kind"] == "routed":
        chosen = final["labels"]
    elif final["kind"] == NONE:
        chosen = [NONE]
    else:
        chosen = []
    return {
        "case": case["name"],
        "gold": sorted(gold),
        "head": sorted(chosen),
        "decision": final["kind"],
        "labels": final.get("labels", []),
        "rawDecision": raw["kind"],
        "carried": final != raw,
        "exact": set(chosen) == gold,
        "fellBack": final["kind"] == "uncertain",
        "scores": {label: round(scores.get(label, 0.0), 3) for label in [*labels, NONE]},
    }


def chat_messages(system, case):
    turns = [
        {"role": "user" if turn["role"] == "user" else "assistant", "content": turn["content"]}
        for turn in case["history"]
    ]
    return [{"role": "system", "content": system}, *turns, {"role": "user", "content": case["userMessage"]}]


def wait_until_ready(process, port, log_path, opener, timeout=300):
    deadline = time.monotonic() + timeout
    while True:
        if process.poll() is not None:
            sys.exit(f"llama-server stopped; see {log_path}")
        try:
            opener.open(f"http://127.0.0.1:{port}/health", timeout=2).close()
            return
        except OSError:
            if time.monotonic() > deadline:
                sys.exit(f"llama-server did not become ready; see {log_path}")
            time.sleep(0.5)


@contextlib.contextmanager
def chat_server(binary, gguf, ctx, threads, log_path):
    """A llama-server for chat completions: one slot of `ctx` tokens, no embedding mode."""
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    environment = {k: v for k, v in os.environ.items() if not k.startswith("LLAMA_")}
    environment["LD_LIBRARY_PATH"] = str(binary.parent)
    command = [
        str(binary), "-m", str(gguf), "-t", str(threads), "-c", str(ctx), "-np", "1",
        "--host", "127.0.0.1", "--port", str(port),
    ]
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with open(log_path, "w") as log:
        process = subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT, env=environment)
        try:
            wait_until_ready(process, port, log_path, opener)
            yield port
        finally:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()


def stream_reply(opener, port, messages, ctx, max_tokens, temperature):
    body = {
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "stream": True,
        "stream_options": {"include_usage": True},
    }
    request = urllib.request.Request(
        f"http://127.0.0.1:{port}/v1/chat/completions",
        json.dumps(body).encode("utf-8"),
        {"Content-Type": "application/json"},
    )
    started = time.monotonic()
    first = None
    pieces, usage, timings = [], {}, {}
    try:
        with opener.open(request, timeout=900) as response:
            for raw in response:
                line = raw.decode("utf-8", "replace").strip()
                if not line.startswith("data:"):
                    continue
                payload = line[len("data:"):].strip()
                if payload == "[DONE]":
                    break
                event = json.loads(payload)
                usage = event.get("usage") or usage
                timings = event.get("timings") or timings
                for choice in event.get("choices") or []:
                    piece = (choice.get("delta") or {}).get("content")
                    if piece:
                        if first is None:
                            first = time.monotonic()
                        pieces.append(piece)
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")
        context_error = error.code == 400 and ("exceed" in detail.lower() or "context" in detail.lower())
        return {
            "reply": "",
            "error": f"HTTP {error.code}: {detail[:300]}",
            "exceeded": context_error,
            "promptTokens": None,
            "completionTokens": None,
            "ttftMs": None,
            "totalMs": round((time.monotonic() - started) * 1000),
        }
    prompt_tokens = usage.get("prompt_tokens", timings.get("prompt_n"))
    completion_tokens = usage.get("completion_tokens", timings.get("predicted_n"))
    return {
        "reply": "".join(pieces),
        "error": None,
        "exceeded": prompt_tokens is not None and prompt_tokens >= ctx,
        "promptTokens": prompt_tokens,
        "completionTokens": completion_tokens,
        "ttftMs": None if first is None else round((first - started) * 1000),
        "totalMs": round((time.monotonic() - started) * 1000),
    }


def mean_of(values):
    present = [value for value in values if value is not None]
    return sum(present) / len(present) if present else None


def fmt(value, digits=0):
    return "-" if value is None else f"{value:.{digits}f}"


def render_markdown(label, identity, prompts, cases, routing, rows, head_note):
    lines = [
        f"# Coach context replay: {label}",
        "",
        f"Chat model {identity['chatModel']}; context {identity['ctx']} tokens; max tokens {identity['maxTokens']}; "
        f"temperature {identity['temperature']}; follow-up {identity['followUp']}.",
        "",
        "Scoring is not automated. Read each reply against its rubric, or give this file to a judge model.",
        "",
    ]
    if head_note:
        lines += [head_note, ""]
    lines += ["## Prompt size and latency by condition", "",
              "| Condition | Rows | Mean prompt tokens | Mean time to first token (ms) | Mean total (ms) | Context exceeded |",
              "|---|---|---|---|---|---|"]
    for condition in CONDITIONS:
        group = [row for row in rows if row["condition"] == condition]
        if not group:
            lines.append(f"| {condition} | 0 | - | - | - | - |")
            continue
        lines.append(
            f"| {condition} | {len(group)} | {fmt(mean_of([r['promptTokens'] for r in group]))} | "
            f"{fmt(mean_of([r['ttftMs'] for r in group]))} | {fmt(mean_of([r['totalMs'] for r in group]))} | "
            f"{sum(1 for r in group if r['exceeded'])} |"
        )
    lines.append("")
    lines += ["## Routing: head against gold", ""]
    if routing:
        exact = sum(1 for r in routing if r["exact"])
        fell = sum(1 for r in routing if r["fellBack"])
        lines.append(f"Exact match {exact} of {len(routing)} ({exact / len(routing):.0%}). "
                     f"Fell back to today's context: {fell}.")
        lines += ["", "| Case | Gold | Head | Decision | Exact |", "|---|---|---|---|---|"]
        for r in routing:
            lines.append(f"| {r['case']} | {', '.join(r['gold']) or '-'} | {', '.join(r['head']) or '-'} | "
                         f"{r['decision']}{' (carried)' if r['carried'] else ''} | {'yes' if r['exact'] else 'no'} |")
    else:
        lines.append("The head was not used, so there is no routing comparison.")
    lines.append("")
    lines += ["## Replies", ""]
    by_case = {}
    for row in rows:
        by_case.setdefault(row["case"], {})[row["condition"]] = row
    for case in cases:
        if case["name"] not in by_case:
            continue
        lines += [f"### {case['name']}", "",
                  f"Scenario {case.get('scenario') or '-'}; language {case['language']}.", "",
                  f"User: {case['userMessage']}", ""]
        lines += ["Rubric:"] + [f"- {item}" for item in case["rubric"]] + [""]
        for condition in CONDITIONS:
            row = by_case[case["name"]].get(condition)
            if row is None:
                lines += [f"**{condition}**: not run.", ""]
                continue
            header = (f"**{condition}** (source {row['source']}; prompt {fmt(row['promptTokens'])} tokens; "
                      f"first token {fmt(row['ttftMs'])} ms)")
            lines += [header, ""]
            if row["error"]:
                lines += [f"> error: {row['error']}", ""]
            text = row["reply"].strip() or "(empty reply)"
            lines += ["> " + part if part else ">" for part in text.splitlines()] + [""]
    return "\n".join(lines) + "\n"


def selftest(prompts_path):
    checks = 0

    def check(condition, message):
        nonlocal checks
        checks += 1
        if not condition:
            sys.exit(f"selftest failed: {message}")

    rules = json.loads(RULES_DEFAULT.read_text(encoding="utf-8"))
    labels = list(rules["priority"])

    check(decide_labels({"goals": 0.9, "plan": 0.6, "body": 0.55, "muscle_load": 0.51}, rules, labels)
          == {"kind": "routed", "labels": ["goals", "plan", "body"]}, "maxLabels keeps the three best")
    check(decide_labels({NONE: 0.8, "body": 0.4}, rules, labels) == {"kind": NONE}, "none alone passes")
    check(decide_labels({NONE: 0.8, "body": 0.6}, rules, labels) == {"kind": "routed", "labels": ["body"]},
          "data labels win over none")
    check(decide_labels({}, rules, labels) == {"kind": "uncertain"}, "nothing passes")

    routed = {"kind": "routed", "labels": ["lift_history"]}
    check(carry_forward({"kind": "uncertain"}, routed, "and last week?", rules) == routed, "short follow-up carries")
    check(carry_forward({"kind": "uncertain"}, routed, "tell me how my week of training went overall", rules)
          == {"kind": "uncertain"}, "long message does not carry")
    check(carry_forward({"kind": NONE}, {"kind": NONE}, "and last week?", rules) == {"kind": NONE},
          "a none previous does not carry")

    blocks = [
        {"label": "lift_history", "long": "L" * 50, "short": "S" * 10},
        {"label": "body", "long": "B" * 60, "short": "B" * 60},
        {"label": "app_help", "long": "C" * 40, "short": "c" * 5},
    ]
    fit_rules = {"priority": ["lift_history", "body", "app_help"]}
    fitted = fit_blocks(blocks, 100, fit_rules)
    check(fitted["text"] == "S" * 10 + "\n" + "B" * 60 + "\n" + "c" * 5, "shrinks the lowest priority first")
    check(fitted["shrunk"] == ["app_help", "lift_history"], "shrunk lists only changed forms, lowest first")
    check(fitted["dropped"] == [], "nothing dropped when shrinking is enough")
    dropped = fit_blocks(blocks, 20, fit_rules)
    check(dropped["text"] == "S" * 10, "drops the lowest priority once nothing is left to shrink")
    check(dropped["dropped"] == ["app_help", "body"], "drop order follows priority")
    check(dropped["shrunk"] == ["lift_history"], "shrunk drops labels that did not survive")

    budget = data_budget(CONTEXT_CHARS, rules)
    check(isinstance(budget, int) and budget >= rules["budget"]["minDataChars"], "budget is an int above the floor")

    vector_head = {
        "labels": ["lift_history", NONE],
        "weights": [[1.0, 0.0], [0.0, 1.0]],
        "bias": [-0.5, -10.0],
        "dimension": 2,
    }
    vectors = {"how's my bench": [1.0, 0.0], "and last week?": [0.0, 0.0]}
    case = {
        "name": "sample",
        "history": [{"role": "user", "content": "how's my bench"}, {"role": "coach", "content": "Fine."}],
        "userMessage": "and last week?",
        "gold": ["lift_history"],
        "goldNone": False,
    }
    carried = routing_for_case(case, vectors, vector_head, rules, "carry")
    check(carried["head"] == ["lift_history"] and carried["carried"], "a follow-up carries the routed history")
    plain = routing_for_case(case, vectors, vector_head, rules, "none")
    check(plain["decision"] == "uncertain" and plain["fellBack"], "without carry the follow-up falls back")
    check(carried["exact"], "exact compares the head with gold")

    if prompts_path is not None:
        prompts = json.loads(Path(prompts_path).read_text(encoding="utf-8"))
        check(prompts.get("format") == PROMPTS_FORMAT, "the prompts file has the replay format")
        budget = data_budget(prompts["contextChars"]["gguf"], prompts["rules"])
        for case in prompts["cases"]:
            fitted_gold = fitted_for([label for label in case["gold"] if label != NONE], case["blocks"], budget,
                                     prompts["rules"])
            check(fitted_gold["text"] == case["goldFit"]["text"], f"{case['name']}: gold fit differs")
            check(rebuild_prompt(case["promptParts"], case["goldFit"]["text"]) == case["prompts"]["gold"],
                  f"{case['name']}: gold prompt does not rebuild")
            check(fitted_gold["shrunk"] == case["goldFit"]["shrunk"], f"{case['name']}: shrunk differs")
            check(fitted_gold["dropped"] == case["goldFit"]["dropped"], f"{case['name']}: dropped differs")
        print(f"Gold fit reproduced for {len(prompts['cases'])} cases.")
    print(f"selftest passed ({checks} checks)")


def parse_args(argv):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--server")
    parser.add_argument("--gguf")
    parser.add_argument("--encoder-sha256")
    parser.add_argument("--work")
    parser.add_argument("--chat-model")
    parser.add_argument("--prompts")
    parser.add_argument("--head", default=str(HEAD_DEFAULT))
    parser.add_argument("--ctx", type=int, default=4096)
    parser.add_argument("--max-tokens", type=int, default=200)
    parser.add_argument("--temperature", type=float, default=0.0)
    parser.add_argument("--out")
    parser.add_argument("--cases")
    parser.add_argument("--label")
    parser.add_argument("--follow-up", choices=FOLLOW_UP_MODES, default="carry")
    parser.add_argument("--selftest", action="store_true")
    return parser.parse_args(argv)


def main():
    args = parse_args(sys.argv[1:])
    if args.selftest:
        selftest(args.prompts)
        return
    for name in ("server", "gguf", "encoder_sha256", "work", "chat_model"):
        if getattr(args, name) is None:
            sys.exit(f"--{name.replace('_', '-')} is required")

    from llama_server import BATCHING, embed_cached, embedding_cache, llama_server, server_build

    work = Path(args.work)
    out = Path(args.out) if args.out else work / "replay"
    prompts_path = Path(args.prompts) if args.prompts else work / "replay-prompts.json"
    label = args.label or Path(args.chat_model).stem
    prompts = json.loads(prompts_path.read_text(encoding="utf-8"))
    if prompts.get("format") != PROMPTS_FORMAT or prompts.get("version") != 1:
        sys.exit(f"{prompts_path} is not a {PROMPTS_FORMAT} version 1 file.")
    rules = prompts["rules"]
    cases = prompts["cases"]
    if args.cases:
        wanted = [name.strip() for name in args.cases.split(",") if name.strip()]
        known = {case["name"] for case in cases}
        unknown = [name for name in wanted if name not in known]
        if unknown:
            sys.exit(f"No such case: {', '.join(unknown)}")
        cases = [case for case in cases if case["name"] in wanted]

    head = None
    head_note = None
    head_path = Path(args.head)
    if not head_path.exists():
        head_note = f"The head was not used: {head_path} does not exist."
    else:
        candidate = json.loads(head_path.read_text(encoding="utf-8"))
        if candidate.get("untrained"):
            head_note = "The head condition was skipped: the head is the untrained placeholder."
        else:
            if candidate.get("encoderSha256") != args.encoder_sha256:
                sys.exit("The head was trained for another encoder file than --encoder-sha256.")
            if candidate.get("smoke"):
                print("Warning: the head is a smoke head.")
            head = candidate
    if head is not None and sorted(head["labels"]) != sorted([*rules["priority"], NONE]):
        sys.exit("The head's labels differ from the routing priority list in the rules.")

    identity = {
        "chatModel": Path(args.chat_model).name,
        "ctx": args.ctx,
        "maxTokens": args.max_tokens,
        "temperature": args.temperature,
        "followUp": args.follow_up,
        "promptsSha256": sha256_file(prompts_path),
        "headSha256": sha256_file(head_path) if head is not None else None,
    }

    routing = []
    if head is not None:
        texts = []
        for case in cases:
            texts += embedding_texts(case, args.follow_up)
        unique = list(dict.fromkeys(texts))
        binary = Path(args.server)
        cache = embedding_cache(work, args.encoder_sha256, server_build(binary))
        print(f"Embedding {len(unique)} messages with the encoder", flush=True)
        with llama_server(binary, Path(args.gguf), max(1, min(8, (os.cpu_count() or 2) // 2)),
                          work / f"replay-{label}-encoder.log", BATCHING) as post:
            vectors_array = embed_cached(post, unique, cache)
        vectors = {text: [float(value) for value in row] for text, row in zip(unique, vectors_array)}
        routing = [routing_for_case(case, vectors, head, rules, args.follow_up) for case in cases]

    result_path = out / f"replay-{label}.json"
    out.mkdir(parents=True, exist_ok=True)
    if result_path.exists():
        saved = json.loads(result_path.read_text(encoding="utf-8"))
        if saved.get("identity") != identity:
            sys.exit(f"{result_path} was made with other settings or prompts; delete it or use another --label.")
        rows = saved["rows"]
    else:
        rows = []
    done = {(row["case"], row["condition"]) for row in rows}

    def save():
        document = {"format": RESULT_FORMAT, "version": 1, "label": label, "identity": identity,
                    "routing": routing, "rows": rows}
        write_atomic(result_path, json.dumps(document, ensure_ascii=False, indent=1) + "\n")

    routing_by_case = {entry["case"]: entry for entry in routing}
    budget = data_budget(prompts["contextChars"]["gguf"], rules)
    binary = Path(args.server)
    pending = []
    for case in cases:
        for condition in CONDITIONS:
            if (case["name"], condition) in done:
                continue
            if condition == "head" and head is None:
                continue
            if condition == "today":
                prompt, source, chosen = case["prompts"]["today"], "today", []
            elif condition == "none":
                prompt, source, chosen = case["prompts"]["none"], "none", []
            elif condition == "gold":
                prompt, source = case["prompts"]["gold"], "gold"
                chosen = [label for label in case["gold"] if label != NONE]
            else:
                decision = routing_by_case[case["name"]]
                if decision["decision"] == "routed":
                    prompt = routed_prompt(case, decision["labels"], budget, rules)
                    source, chosen = "head", decision["labels"]
                elif decision["decision"] == NONE:
                    prompt, source, chosen = case["prompts"]["none"], "head (none)", []
                else:
                    prompt, source, chosen = case["prompts"]["today"], "today (head uncertain)", []
            pending.append((case, condition, prompt, source, chosen))

    if pending:
        print(f"Chat model {identity['chatModel']}: {len(pending)} replies to make", flush=True)
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with chat_server(binary, Path(args.chat_model), args.ctx, max(1, min(8, (os.cpu_count() or 2) // 2)),
                         work / f"replay-{label}-chat.log") as port:
            for case, condition, prompt, source, chosen in pending:
                outcome = stream_reply(opener, port, chat_messages(prompt, case), args.ctx, args.max_tokens,
                                       args.temperature)
                rows.append({
                    "case": case["name"],
                    "condition": condition,
                    "source": source,
                    "labels": chosen,
                    "promptChars": js_length(prompt),
                    **outcome,
                })
                save()
                print(f"  {case['name']} {condition}: {outcome['promptTokens']} prompt tokens", flush=True)
    save()

    write_atomic(out / f"replay-{label}.md",
                 render_markdown(label, identity, prompts, cases, routing, rows, head_note))
    print(f"Wrote {result_path} and {out / f'replay-{label}.md'}")


if __name__ == "__main__":
    main()
