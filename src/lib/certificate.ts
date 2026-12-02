"use client";

import { jsPDF } from "jspdf";
import type { Registration } from "./types";

const PAGE_W = 297;
const PAGE_H = 165.76; // Matches the 1376x768 certificate background aspect ratio
const CENTER_X = PAGE_W / 2;

const cachedImages = new Map<string, Promise<string>>();

function loadImage(url: string, label: string): Promise<string> {
  let image = cachedImages.get(url);
  if (!image) {
    image = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${label}.`);
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`Could not read ${label}.`));
            reader.readAsDataURL(blob);
          }),
      )
      .catch((error) => {
        cachedImages.delete(url);
        throw error;
      });
    cachedImages.set(url, image);
  }
  return image;
}

/**
 * The two signatories stand on the printed lines on either side of the ribbon.
 * Both signatures get the same height, so that they look equally big.
 */
const SIGNATURES = [
  { alias: "avenpro-sign-rajni", url: "/signatures/rajni.png", ratio: 307 / 700, centerX: 64.1 },
  { alias: "avenpro-sign-rajveer", url: "/signatures/rajveer.png", ratio: 416 / 800, centerX: 233.7 },
];
const SIGN_HEIGHT = 13;
const SIGN_MAX_WIDTH = 36;
const SIGN_LINE_Y = 124.8; // the printed lines
const SIGN_LABEL_Y = 132.8;
const SIGN_LABEL_WIDTH = 47;

function formatCertificateDate(eventDate?: string): string {
  const parsed = eventDate ? new Date(eventDate) : new Date();
  const valid = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  return valid.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function fitTextSize(pdf: jsPDF, text: string, maxWidth: number, startSize: number, minSize: number): number {
  let size = startSize;
  pdf.setFontSize(size);
  while (size > minSize && pdf.getTextWidth(text) > maxWidth) {
    size -= 0.5;
    pdf.setFontSize(size);
  }
  return size;
}

function safeFilePart(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "certificate"
  );
}

function drawPage(
  pdf: jsPDF,
  bgDataUrl: string,
  signatures: string[],
  {
    participantName,
    teamName,
    sportName,
    dateText,
  }: {
    participantName: string;
    teamName?: string;
    sportName: string;
    dateText: string;
  },
) {
  pdf.addImage(bgDataUrl, "JPEG", 0, 0, PAGE_W, PAGE_H, "avenpro-cert-bg", "FAST");

  // Large bold main heading matching sample 2 proportions
  pdf.setFont("times", "bold");
  pdf.setFontSize(36);
  pdf.setTextColor(11, 61, 27);
  pdf.text("CERTIFICATE", CENTER_X, 50.5, { align: "center" });

  // Subtitle with flanking green divider lines
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(13.5);
  pdf.setTextColor(28, 36, 32);
  pdf.text("OF PARTICIPATION", CENTER_X, 59.0, { align: "center" });
  pdf.setDrawColor(20, 96, 44);
  pdf.setLineWidth(0.4);
  pdf.line(84, 57.5, 118, 57.5);
  pdf.line(179, 57.5, 213, 57.5);

  // Presentation label
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9.5);
  pdf.setTextColor(28, 36, 32);
  pdf.text("THIS CERTIFICATE IS PROUDLY PRESENTED TO", CENTER_X, 67.5, { align: "center" });

  // Participant name
  const displayName = participantName.trim() || "Participant";
  pdf.setFont("times", "bold");
  fitTextSize(pdf, displayName, 185, 27, 15);
  pdf.setTextColor(28, 36, 32);
  pdf.text(displayName, CENTER_X, 79.5, { align: "center" });

  // Name underline
  pdf.setDrawColor(45, 55, 50);
  pdf.setLineWidth(0.35);
  pdf.line(74, 82.5, 223, 82.5);

  const cleanTeam = teamName?.trim() ?? "";
  const hasTeam = cleanTeam.length > 0;
  if (hasTeam) {
    pdf.setFont("helvetica", "bold");
    const teamLabel = `Team: ${cleanTeam}`;
    fitTextSize(pdf, teamLabel, 185, 12.5, 9.5);
    pdf.setTextColor(11, 61, 27);
    pdf.text(teamLabel, CENTER_X, 89.0, { align: "center" });
  }

  // Wide bold forest-green highlight line featuring the sport / talent name
  const cleanSport = sportName.trim();
  const headline = `FOR PARTICIPATING IN ${cleanSport.toUpperCase()}`;
  pdf.setFont("times", "bold");
  fitTextSize(pdf, headline, 222, hasTeam ? 21 : 23, 13.5);
  pdf.setTextColor(20, 96, 44);
  pdf.text(headline, CENTER_X, hasTeam ? 97.6 : 95.5, { align: "center" });

  // Rich 2-line recognition paragraph
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10.5);
  pdf.setTextColor(39, 39, 42);
  const line1 = hasTeam
    ? "In recognition of active participation, teamwork, and exemplary sportsmanship shown"
    : "In recognition of dedication, skill, and exemplary spirit shown in";
  const line2 = hasTeam
    ? `for ${cleanTeam} in ${cleanSport} at the AvenPro Universal Sports & Talent Competition.`
    : `${cleanSport} at the AvenPro Universal Sports & Talent Competition.`;
  const line1Fit = fitTextSize(pdf, line1, 220, 10.5, 8.5);
  const line2Fit = fitTextSize(pdf, line2, 220, 10.5, 8.5);
  pdf.setFontSize(Math.min(line1Fit, line2Fit));
  pdf.text(line1, CENTER_X, hasTeam ? 104.6 : 103.5, { align: "center" });
  pdf.text(line2, CENTER_X, hasTeam ? 110.0 : 109.5, { align: "center" });

  // The date sits in the middle, above the ribbon.
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(28, 36, 32);
  pdf.text(`Date: ${dateText}`, CENTER_X, 116.9, { align: "center" });

  SIGNATURES.forEach((sign, i) => {
    const width = Math.min(SIGN_MAX_WIDTH, SIGN_HEIGHT / sign.ratio);
    const height = width * sign.ratio;
    pdf.addImage(signatures[i], "PNG", sign.centerX - width / 2, SIGN_LINE_Y - 0.8 - height, width, height, sign.alias, "FAST");
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(28, 36, 32);
    fitTextSize(pdf, "AUTHORIZED SIGNATURE", SIGN_LABEL_WIDTH, 12, 6);
    pdf.text("AUTHORIZED SIGNATURE", sign.centerX, SIGN_LABEL_Y, { align: "center" });
  });
}

/** Downloads a single-page or multi-page (all team members) AvenPro Certificate of Participation PDF. */
export async function downloadCertificatesPdf(
  registration: Registration,
  { eventDate, memberName }: { eventDate?: string; memberName?: string } = {},
) {
  const [bgDataUrl, ...signatures] = await Promise.all([
    loadImage("/certificate-bg.jpg", "certificate template"),
    ...SIGNATURES.map((s) => loadImage(s.url, "signature")),
  ]);
  const dateText = formatCertificateDate(eventDate);
  const teamName = registration.type === "group" ? registration.teamName : undefined;

  const names = memberName
    ? [memberName]
    : registration.type === "group" && registration.members.length > 0
      ? registration.members.map((m) => m.name).filter((n) => n.trim().length > 0)
      : [registration.participantName];

  const finalNames = names.length > 0 ? names : [registration.participantName];
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [PAGE_W, PAGE_H], compress: true });

  finalNames.forEach((name, index) => {
    if (index > 0) pdf.addPage([PAGE_W, PAGE_H], "landscape");
    drawPage(pdf, bgDataUrl, signatures, {
      participantName: name,
      teamName,
      sportName: registration.competitionName,
      dateText,
    });
  });

  const slug = safeFilePart(registration.competitionName);
  const label = safeFilePart(
    memberName ?? (registration.type === "group" ? registration.teamName || registration.participantName : registration.participantName),
  );
  const suffix = finalNames.length > 1 ? "team-certificates" : "certificate";
  pdf.save(`${slug}-${label}-${suffix}.pdf`);
}
