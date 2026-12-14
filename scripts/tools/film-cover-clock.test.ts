import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { offsetSidecar, publishCoverCard } from "./film-cover-clock.mjs";

const ffmpeg = process.env.WL_FFMPEG ?? "ffmpeg", ffprobe = process.env.WL_FFPROBE ?? "ffprobe";
const media = (...args: string[]) => execFileSync(ffmpeg, ["-v", "error", "-nostdin", "-n", ...args],
  { timeout: 30000, maxBuffer: 1 << 22 });

describe("cover offset applies once to independently delivered tracks", () => {
  it("keeps punctuation, VTT geometry, bilingual text and ASS karaoke durations", () => {
    expect(offsetSidecar("1\r\n00:59:59,850 --> 01:00:01,550\r\n你好, world\r\n", "中文.srt", 1.2))
      .toEqual({ cueCount: 1, text: "1\r\n01:00:01,050 --> 01:00:02,750\r\n你好, world\r\n" });
    expect(offsetSidecar("WEBVTT\n\n00:01.000 --> 00:02.300 align:left\nOK", "a.vtt", 29 / 24).text)
      .toBe("WEBVTT\n\n00:00:02.208 --> 00:00:03.508 align:left\nOK");
    expect(offsetSidecar("Dialogue: 0,0:00:00.00,0:00:02.00,Base,{\\k10}我, {\\k20}你", "a.ass", 29 / 24).text)
      .toBe("Dialogue: 0,0:00:01.21,0:00:03.21,Base,{\\k10}我, {\\k20}你");
  });
  it("rejects unparsed rows, invalid timestamps or invalid offsets", () => {
    expect(() => offsetSidecar("00:01.000 --> 00:02.000\nbad --> bad", "a.vtt", 1)).toThrow(/CUES_UNREADABLE/);
    expect(() => offsetSidecar("00:77.000 --> 00:88.000", "a.srt", 1)).toThrow(/CLOCK_INVALID/);
    expect(() => offsetSidecar("", "a.ass", Number.NaN)).toThrow(/OFFSET_INVALID/);
  });
  it.each([true, false])("uses the exact frame boundary at 24fps with audio=%s and rejects a second card", async audio => {
    const dir = mkdtempSync(join(tmpdir(), "matrix cover-"));
    try {
      const body = join(dir, "clean.mp4"), still = join(dir, "标题.png"), output = join(dir, "publication.mp4");
      media("-f", "lavfi", "-i", "color=c=blue:s=96x160", "-frames:v", "1", still);
      media("-f", "lavfi", "-i", "color=c=red:s=160x90:r=24:d=1",
        ...(audio ? ["-f", "lavfi", "-i", "sine=frequency=540:sample_rate=48000:duration=1", "-c:a", "aac"] : ["-an"]), "-c:v", "libx264", body);
      const before = readFileSync(body), options = { body, still, output, ffmpeg, ffprobe, fps: 24 };
      const receipt = await publishCoverCard(options);
      expect(receipt).toMatchObject({ coverFrames: 29, offsetSeconds: 29 / 24, delaySamples: audio ? 58000 : 0,
        after: { width: 160, height: 90, videoFrames: 53, hasAudio: audio } });
      const rgb = (frame: number) => media("-i", output, "-vf", `select=eq(n\\,${frame}),crop=16:16,scale=1:1`,
        "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-");
      expect(rgb(28)[2]).toBeGreaterThan(240);
      expect(rgb(29)[0]).toBeGreaterThan(240);
      if (audio) {
        const pcm = media("-i", output, "-map", "0:a:0", "-ac", "1", "-ar", "48000", "-f", "s16le", "-");
        const peak = (from: number, end: number) => {
          let value = 0;
          for (let i = from; i < end; i++) value = Math.max(value, Math.abs(pcm.readInt16LE(2 * i)));
          return value;
        };
        expect(peak(0, 57600)).toBeLessThan(20);
        expect(peak(58000, 58300)).toBeGreaterThan(1000);
      }
      expect(readFileSync(body)).toEqual(before);
      const duplicate = join(dir, "duplicate.mp4");
      await expect(publishCoverCard({ ...options, body: output, output: duplicate })).rejects.toThrow(/ALREADY_PRESENT/);
      expect(existsSync(duplicate)).toBe(false);
      await expect(publishCoverCard({ ...options, output: body })).rejects.toThrow(/INPUT_ALIAS/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }, 60_000);
});
