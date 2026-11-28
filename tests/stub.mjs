// Just enough browser to import the engine in Node.
Object.assign(globalThis, { addEventListener() {}, removeEventListener() {} });
globalThis.window ??= globalThis;
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, append() {}, classList: { add() {} } }) };
