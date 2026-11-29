/**
 * What a voice command needs and a headless browser does not have: a microphone that hears what
 * the test says, an AI that answers what the test wants, and a camera worth looking through. All
 * are stand-ins at the edge (the Web Speech API, the provider's HTTP endpoint and
 * `getUserMedia`), so every screen in between is the app's own.
 */
import type { Page } from '@playwright/test';

/** Drives the fake recognizer from the test. Every call is about the hold in progress. */
export type FakeSpeechControl = {
  /** What the microphone permission reads as on the next hold. */
  setPermission: (state: 'granted' | 'denied') => void;
  /** Keeps the recognizer from ending when the button is let go, so "Finishing" stays up. */
  holdEnd: (hold: boolean) => void;
  /** One recognition result: what has been heard so far (`isFinal` closes the sentence). */
  say: (text: string, isFinal: boolean) => void;
  /** Interim results growing a word at a time, as a person speaking would produce them. */
  dictate: (text: string, msPerWord: number) => void;
  /** A recognizer error with this Web Speech API code, after which the session ends. */
  fail: (code: string) => void;
  end: () => void;
};

declare global {
  interface Window {
    __fakeSpeech: FakeSpeechControl;
  }
}

/** Runs in the page before the app does, so it must use nothing from this module. */
function installInPage() {
  let current: EventTarget | null = null;
  let permission = 'granted';
  let isEndHeld = false;
  let timer: number | undefined;

  const emit = (type: string, detail: object = {}) => {
    current?.dispatchEvent(Object.assign(new Event(type), detail));
  };

  const say = (transcript: string, isFinal: boolean) => {
    const alternatives = Object.assign([{ transcript, confidence: 0.9 }], { isFinal });
    emit('result', { resultIndex: 0, results: [alternatives] });
  };

  class FakeRecognition extends EventTarget {
    start() {
      current = this;
      window.setTimeout(() => this.dispatchEvent(new Event('start')), 30);
    }

    stop() {
      if (!isEndHeld) {
        window.setTimeout(() => this.dispatchEvent(new Event('end')), 60);
      }
    }

    abort() {
      window.clearInterval(timer);
    }
  }

  for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
    Object.defineProperty(window, name, {
      configurable: true,
      writable: true,
      value: FakeRecognition,
    });
  }

  const query = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = (descriptor) =>
    String(descriptor.name) === 'microphone'
      ? Promise.resolve({ state: permission } as PermissionStatus)
      : query(descriptor);

  window.__fakeSpeech = {
    setPermission: (state) => {
      permission = state;
    },
    holdEnd: (hold) => {
      isEndHeld = hold;
    },
    say,
    dictate: (text, msPerWord) => {
      const words = text.split(' ');
      let count = 0;
      window.clearInterval(timer);
      timer = window.setInterval(() => {
        count += 1;
        say(words.slice(0, count).join(' '), false);
        if (count >= words.length) {
          window.clearInterval(timer);
        }
      }, msPerWord);
    },
    fail: (code) => {
      emit('error', { error: code, message: code });
      emit('end');
    },
    end: () => {
      window.clearInterval(timer);
      emit('end');
    },
  };
}

export async function installFakeSpeech(page: Page) {
  await page.addInitScript(installInPage);
}

/** Runs in the page before the app does, so it must use nothing from this module. */
function installCameraInPage() {
  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  // Bar and gap widths with no barcode's start pattern, so the scanner never reads a product.
  const widths = [5, 9, 3, 5, 13, 7, 3, 11, 5, 3, 9, 9, 7, 3, 5, 13, 3, 7];

  const draw = (context: CanvasRenderingContext2D) => {
    context.fillStyle = '#1d1916';
    context.fillRect(0, 0, 720, 1280);
    // The package, its top flap and its label.
    context.fillStyle = '#7d5f41';
    context.fillRect(70, 230, 580, 800);
    context.fillStyle = '#6d5238';
    context.fillRect(70, 230, 580, 70);
    context.fillStyle = '#f1ece2';
    context.fillRect(130, 440, 460, 260);

    context.fillStyle = '#17130f';
    let x = 170;
    for (let index = 0; x < 545; index += 1) {
      const width = widths[index % widths.length];
      if (index % 2 === 0) {
        context.fillRect(x, 475, Math.min(width, 550 - x), 160);
      }

      x += width;
    }

    context.textAlign = 'center';
    context.font = '28px monospace';
    context.fillText('0 12345 67890 5', 360, 675);
    context.fillStyle = '#f1ece2';
    context.font = 'bold 64px sans-serif';
    context.fillText('ROLLED OATS', 360, 830);
    context.font = '36px sans-serif';
    context.fillText('500 g', 360, 890);
  };

  navigator.mediaDevices.getUserMedia = async (constraints) => {
    if (!constraints?.video) {
      return getUserMedia(constraints);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 1280;
    const context = canvas.getContext('2d') as CanvasRenderingContext2D;
    draw(context);
    // A captured canvas sends a frame only when it is drawn on.
    window.setInterval(() => draw(context), 100);

    return canvas.captureStream(10);
  };
}

/** A camera looking at a package with a barcode, in place of the browser's moving test pattern. */
export async function installFakeCamera(page: Page) {
  await page.addInitScript(installCameraInPage);
}

type Answer = { status: number; value: unknown };

export type FakeAi = {
  /** Answers every request for this reply schema with `value`, until told otherwise. */
  reply: (schema: string, value: unknown) => void;
  /** Answers every request for this reply schema with an HTTP error. */
  fail: (schema: string, status: number) => void;
  /** Leaves requests for this schema waiting until the returned function answers them. */
  hold: (schema: string) => (value: unknown) => void;
  /** Schema names that were asked for without an answer being set: the run should have none. */
  unexpected: string[];
};

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

function completion(value: unknown) {
  return {
    id: 'screenshot',
    object: 'chat.completion',
    created: 0,
    model: 'screenshot',
    choices: [
      {
        index: 0,
        finish_reason: 'stop',
        message: { role: 'assistant', content: JSON.stringify(value) },
      },
    ],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
}

/**
 * Stands in for the OpenAI API (the app is set up with a made-up key), choosing each answer by the
 * name of the JSON schema the request asks for. Nothing reaches OpenAI.
 */
export async function installFakeAi(page: Page): Promise<FakeAi> {
  const answers = new Map<string, Promise<Answer>>();
  const unexpected: string[] = [];

  await page.route('https://api.openai.com/**', async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: CORS_HEADERS });
      return;
    }

    const schema: string = request.postDataJSON()?.response_format?.json_schema?.name ?? 'none';
    const pending = answers.get(schema);
    if (!pending) {
      unexpected.push(schema);
    }

    const { status, value } = (await pending) ?? { status: 400, value: null };
    // A reload while a request was held leaves nobody to answer.
    await route
      .fulfill({
        status,
        headers: CORS_HEADERS,
        contentType: 'application/json',
        body: JSON.stringify(
          status === 200 ? completion(value) : { error: { message: 'Screenshot failure' } }
        ),
      })
      .catch(() => undefined);
  });

  return {
    reply: (schema, value) => {
      answers.set(schema, Promise.resolve({ status: 200, value }));
    },
    fail: (schema, status) => {
      answers.set(schema, Promise.resolve({ status, value: null }));
    },
    hold: (schema) => {
      let release: (answer: Answer) => void = () => {};

      answers.set(
        schema,
        new Promise<Answer>((resolve) => {
          release = resolve;
        })
      );

      return (value) => release({ status: 200, value });
    },
    unexpected,
  };
}
