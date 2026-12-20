// The part of jsdom's API the viewer test uses (the package ships no types,
// and the test environment already depends on it).
declare module 'jsdom' {
  export interface JSDOMOptions {
    runScripts?: 'dangerously' | 'outside-only'
    url?: string
  }
  export class JSDOM {
    constructor(html: string, options?: JSDOMOptions)
    readonly window: Window & typeof globalThis
  }
}
