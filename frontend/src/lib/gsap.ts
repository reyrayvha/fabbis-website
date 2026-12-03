"use client";

// Satu tempat untuk mendaftarkan plugin GSAP agar tidak terdaftar berulang.
// Semua plugin di bawah sudah termasuk paket "gsap" (gratis sejak 3.13); tidak ada pustaka tambahan.
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { Flip } from "gsap/Flip";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, Flip, MotionPathPlugin, Draggable, InertiaPlugin, useGSAP);

export const REDUCED = "(prefers-reduced-motion: reduce)";
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

export { gsap, Draggable, Flip, ScrollTrigger, useGSAP };
