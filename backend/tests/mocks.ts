export interface PrismaCall {
  model: string;
  method: string;
  args: unknown[];
}

export type PrismaOverrides = Record<string, Record<string, (...args: any[]) => any>>;

export function createPrismaState(initial: PrismaOverrides = {}) {
  const calls: PrismaCall[] = [];
  const overrides: PrismaOverrides = initial;

  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_target, model) => {
        if (model === '$transaction') {
          return (cbOrArray: unknown) => {
            if (typeof cbOrArray === 'function') {
              return (cbOrArray as (tx: Record<string, unknown>) => unknown)(prisma);
            }
            return Promise.all(cbOrArray as Promise<unknown>[]);
          };
        }
        return new Proxy(
          {},
          {
            get: (_modelTarget, method) =>
              (...args: unknown[]) => {
                const modelName = String(model);
                const methodName = String(method);
                calls.push({ model: modelName, method: methodName, args });
                const fn = overrides[modelName]?.[methodName];
                return fn ? fn(...args) : Promise.resolve(undefined);
              },
          },
        );
      },
    },
  );

  return { prisma, calls, overrides };
}

export type PrismaState = ReturnType<typeof createPrismaState>;

export type MockedClient<T> = T & { calls: Array<{ method: string; args: unknown[] }> };

export function createAiClientState(
  initial: Record<string, (...args: any[]) => any> = {},
) {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  const overrides = { ...initial };

  const client = Object.fromEntries(
    [
      'processLecture',
      'synthesizeNotes',
      'generateQuiz',
      'generateStudyGuide',
      'generateConceptMap',
      'semanticSearch',
      'chatRespond',
    ].map((method) => [
      method,
      (...args: unknown[]) => {
        calls.push({ method, args });
        const fn = overrides[method];
        return fn ? fn(...args) : Promise.resolve(undefined);
      },
    ]),
  );

  return { client, calls, overrides };
}
