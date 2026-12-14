/** Matrix publishes a short cover card before the body. Picture, audio, and all
 * delivered subtitle forms share one measured offset, including fractional fps. */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { linkSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { rhythmFileSha256, rhythmMediaFacts } from "./rhythm-edit.mjs";

export async function publishCoverCard(options: {
  body: string; still: string; output: string; fps: number; ffmpeg: string; ffprobe: string;
}) {
  const { body, still, output, fps, ffmpeg, ffprobe } = options;
  if ([resolve(body), resolve(still)].includes(resolve(output))) throw new Error("COVER_CARD_INPUT_ALIAS");
  if (!Number.isFinite(fps) || fps < 1 || fps > 240) throw new Error("COVER_CARD_FPS_INVALID");
  const probe = (file: string) => JSON.parse(execFileSync(ffprobe,
    ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
    { encoding: "utf8", timeout: 45_000, maxBuffer: 1 << 22 })) as {
      format: { tags?: Record<string, string> };
      streams: Array<{ codec_type: string; codec_name: string; start_time?: string; duration?: string }>;
    };
  const source = probe(body), image = probe(still);
  if (source.format.tags?.workloom_cover_card) throw new Error("COVER_CARD_ALREADY_PRESENT");
  if (image.streams.length !== 1 || image.streams[0]?.codec_name !== "png") throw new Error("COVER_CARD_STILL_REQUIRED");
  const audio = source.streams.filter(row => row.codec_type === "audio");
  if (source.streams.some(row => row.codec_type === "subtitle") || audio.length > 1
      || source.streams.filter(row => row.codec_type === "video").length !== 1) throw new Error("COVER_CARD_BODY_TRACKS_UNSUPPORTED");
  const before = rhythmMediaFacts(body, ffprobe);
  if (!before.videoFrames || Math.abs(before.fps - fps) > 0.001 || before.rotationDegrees !== 0) throw new Error("COVER_CARD_BODY_CLOCK_INVALID");
  const [bodySha256, coverSha256] = await Promise.all([rhythmFileSha256(body), rhythmFileSha256(still)]);
  const coverFrames = Math.round(1.2 * fps), offsetSeconds = coverFrames / fps;
  const delaySamples = Math.round(offsetSeconds * 48000);
  const { width, height } = before;
  const graph = [
    `[1:v]trim=end_frame=${coverFrames},scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,setpts=PTS-STARTPTS[card]`,
    "[0:v]setsar=1,format=yuv420p,setpts=PTS-STARTPTS[body]",
    `[card][body]concat=n=2:v=1:a=0,settb=expr=1/${fps},setpts=N[v]`,
    ...(audio.length ? [`[0:a:0]aresample=48000,adelay=${delaySamples}S:all=1[a]`] : []),
  ].join(";");
  const pending = join(dirname(output), `.card-${randomUUID()}.mp4`);
  try {
    execFileSync(ffmpeg, ["-v", "error", "-nostdin", "-n", "-i", body, "-loop", "1", "-framerate", String(fps), "-i", still,
      "-filter_complex", graph, "-map", "[v]", "-r:v", String(fps), "-c:v", "libx264", "-preset", "medium", "-crf", "18",
      ...(audio.length ? ["-map", "[a]", "-c:a", "aac", "-ar", "48000", "-b:a", "192k"] : ["-an"]),
      "-metadata", `workloom_cover_card=${coverSha256}`, "-movflags", "+faststart+use_metadata_tags", pending],
    { timeout: 600_000, maxBuffer: 1 << 23 });
    const after = rhythmMediaFacts(pending, ffprobe), actual = probe(pending);
    if (after.width !== width || after.height !== height || after.videoFrames !== before.videoFrames + coverFrames
        || Math.abs(after.fps - fps) > 0.001 || before.hasAudio !== after.hasAudio
        || actual.format.tags?.workloom_cover_card !== coverSha256) throw new Error("COVER_CARD_EXPORT_MISMATCH");
    const audioSeconds = (value: typeof source) => Number(value.streams.find(row => row.codec_type === "audio")?.duration);
    if (before.hasAudio && !(Math.abs(audioSeconds(actual) - audioSeconds(source) - offsetSeconds) <= 0.05))
      throw new Error("COVER_CARD_AUDIO_CLOCK_INVALID");
    const outputSha256 = await rhythmFileSha256(pending);
    if (await rhythmFileSha256(body) !== bodySha256 || await rhythmFileSha256(still) !== coverSha256)
      throw new Error("COVER_CARD_INPUT_CHANGED");
    linkSync(pending, output);
    return { schema: "matrix.cover-card/v1", before, after, bodySha256, coverSha256, outputSha256,
      coverFrames, offsetSeconds, delaySamples: before.hasAudio ? delaySamples : 0, qualityReviewed: false };
  } finally { rmSync(pending, { force: true }); }
}

export function offsetSidecar(text: string, filename: string, offsetSeconds: number) {
  if (!Number.isFinite(offsetSeconds) || offsetSeconds <= 0) throw new Error("COVER_SUBTITLE_OFFSET_INVALID");
  const ass = /\.ass$/i.test(filename);
  if (!ass && !/\.(srt|vtt)$/i.test(filename)) throw new Error("COVER_SUBTITLE_FORMAT_UNSUPPORTED");
  const scale = ass ? 100 : 1000, pad = (n: number) => String(n).padStart(2, "0");
  const shift = (value: string) => {
    const m = /^(?:(\d+):)?(\d{2}):(\d{2})([,.])(\d{2,3})$/.exec(value);
    if (!m || Number(m[2]) > 59 || Number(m[3]) > 59 || m[5]!.length !== (ass ? 2 : 3)) throw new Error("COVER_SUBTITLE_CLOCK_INVALID");
    const ticks = ((Number(m[1] ?? 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * scale + Number(m[5]) + Math.round(offsetSeconds * scale);
    const s = Math.floor(ticks / scale), hours = Math.floor(s / 3600);
    return `${ass ? hours : pad(hours)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}${m[4]}${String(ticks % scale).padStart(ass ? 2 : 3, "0")}`;
  };
  let cueCount = 0;
  const shifted = ass ? text.replace(/^(Dialogue:\s*[^,]*,)([^,\r\n]+),([^,\r\n]+),/gmi,
    (_, prefix, start, end) => { cueCount++; return `${prefix}${shift(start)},${shift(end)},`; })
    : text.replace(/^([\d:.,]+)([ \t]+-->[ \t]+)([\d:.,]+)/gm,
      (_, start, marker, end) => { cueCount++; return `${shift(start)}${marker}${shift(end)}`; });
  const count = (text.match(ass ? /^Dialogue:/gmi : /-->/g) ?? []).length;
  if (cueCount === 0 || cueCount !== count) throw new Error("COVER_SUBTITLE_CUES_UNREADABLE");
  return { text: shifted, cueCount };
}
