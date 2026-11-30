/**
 * Shared by the server layout and the client IntroGate.
 *
 * Kept out of IntroGate.tsx on purpose: anything exported from a 'use client'
 * module becomes a client *reference* when a server component imports it, so
 * the layout would receive a proxy object instead of this string.
 */

export const INTRO_KEY = 'faiz-intro-seen'

/** Runs in <head> before first paint; static, tiny, and must never throw. */
export const INTRO_SCRIPT = `try{if(sessionStorage.getItem('${INTRO_KEY}'))document.documentElement.dataset.intro='seen'}catch(e){}`
