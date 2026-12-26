import { workerLimit } from "./worker-limit.ts";

type AnyFunction = (...args: any[]) => unknown;
export type BackgroundFunction<F extends AnyFunction> = (...args: Parameters<F>) => Promise<Awaited<ReturnType<F>>>;

interface Request {
  readonly name: string;
  readonly args: readonly unknown[];
}
type Answer = { readonly ok: true; readonly result: unknown } | { readonly ok: false; readonly error: unknown };

interface Job extends Request {
  resolve(result: any): void;
  reject(error: unknown): void;
}

const STOP_IDLE_AFTER_MS = 30_000;

const originals = new WeakMap<object, AnyFunction>();
let isFunctionWorker = false;

/** Marks a function to run in the background. The build replaces it in browser code with a call to a worker. */
export function markBackground<F extends AnyFunction>(run: F): BackgroundFunction<F> {
  const marked: BackgroundFunction<F> = async (...args) => {
    // Running it here anyway would freeze the page without anyone noticing why.
    if ("location" in globalThis && !isFunctionWorker) {
      throw new Error("A function with runOn.background has to be exported from a file that ends in .background.ts");
    }
    return (await run(...args)) as never;
  };
  originals.set(marked, run);
  return marked;
}

/** Runs one function at a time in each worker, so that calls do not slow each other down. */
class FunctionPool {
  readonly #queue: Job[] = [];
  readonly #idle = new Map<Worker, ReturnType<typeof setTimeout>>();
  readonly #busy = new Map<Worker, Job>();
  readonly #limit = workerLimit();

  run(name: string, args: readonly unknown[]): Promise<any> {
    return new Promise((resolve, reject) => {
      this.#queue.push({ name, args, resolve, reject });
      this.#assign();
    });
  }

  #assign(): void {
    while (this.#queue.length > 0) {
      const worker = this.#takeWorker();
      if (worker === null) return;
      const job = this.#queue.shift()!;
      try {
        worker.postMessage({ name: job.name, args: job.args } satisfies Request);
        this.#busy.set(worker, job);
      } catch (error) {
        // An argument that is no plain data, such as a function.
        job.reject(error);
        this.#rest(worker);
      }
    }
  }

  #takeWorker(): Worker | null {
    const [idle] = this.#idle;
    if (idle !== undefined) {
      const [worker, stop] = idle;
      clearTimeout(stop);
      this.#idle.delete(worker);
      return worker;
    }
    if (this.#busy.size >= this.#limit) return null;
    const worker = new Worker("/harpy/functions.js", { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      const job = this.#release(worker);
      this.#rest(worker);
      if (data.ok) job?.resolve(data.result);
      else job?.reject(data.error);
      this.#assign();
    };
    worker.onerror = ({ message }) => {
      const job = this.#release(worker);
      worker.terminate();
      job?.reject(new Error(`The background function stopped: ${message || "its code could not be loaded"}`));
      this.#assign();
    };
    return worker;
  }

  #release(worker: Worker): Job | undefined {
    const job = this.#busy.get(worker);
    this.#busy.delete(worker);
    return job;
  }

  #rest(worker: Worker): void {
    this.#idle.set(worker, setTimeout(() => {
      this.#idle.delete(worker);
      worker.terminate();
    }, STOP_IDLE_AFTER_MS));
  }
}

let pool: FunctionPool | undefined;

/** What browser code gets in place of a background function. */
export function callInBackground(name: string): (...args: unknown[]) => Promise<any> {
  return (...args) => (pool ??= new FunctionPool()).run(name, args);
}

/** Offers functions to the page or worker that started this one. */
export function startFunctionWorker(functions: ReadonlyMap<string, object>): void {
  isFunctionWorker = true;
  const scope = globalThis as unknown as {
    onmessage: (event: MessageEvent<Request>) => void;
    postMessage(message: Answer): void;
  };
  scope.onmessage = async ({ data: { name, args } }) => {
    try {
      scope.postMessage({ ok: true, result: await originals.get(functions.get(name)!)!(...args) });
    } catch (error) {
      scope.postMessage({ ok: false, error: error instanceof Error ? error : new Error(String(error)) });
    }
  };
}
