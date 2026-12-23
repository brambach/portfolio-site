// What the type checker can't work out from plain JavaScript. Nothing here is loaded by the page.
interface Loose { style: any; hidden: any; dataset: any; value: any; max: any; disabled: any; data: any; offsetWidth: number; offsetHeight: number; tagName: any; closest: any; focus: any; onclick: any; oninput: any; onkeydown: any; onkeyup: any; onpointerdown: any; onpointermove: any; onpointerup: any; onpointercancel: any; _t?: any; _s?: any; t?: any }
interface Element extends Loose {}
interface EventTarget { tagName?: any; closest?: any }
interface Node { data: any }
interface Window { site: any; ready: boolean; webkitAudioContext: typeof AudioContext }
/** The loading screen, from the inline script at the top of the page. */
declare const opening: { level(v: number, t?: number): void; open(): void; fail(): void; brim(): Promise<void> };
