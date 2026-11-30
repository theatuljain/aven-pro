"use client";

import { jsPDF } from "jspdf";
import type { Registration } from "./types";

const PAGE_W = 297;
const PAGE_H = 165.76; // Matches the 1376x768 certificate background aspect ratio
const CENTER_X = PAGE_W / 2;

let cachedBg: Promise<string> | null = null;

function loadBackground(): Promise<string> {
  if (!cachedBg) {
    cachedBg = fetch("/certificate-bg.jpg")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load certificate template.");
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error("Could not read certificate template."));
            reader.readAsDataURL(blob);
          }),
      )
      .catch((error) => {
        cachedBg = null;
        throw error;
      });
  }
  return cachedBg;
}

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
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "certificate";
}

function drawPage(
  pdf: jsPDF,
  bgDataUrl: string,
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

  // Title
  pdf.setFont("times", "bold");
  pdf.setFontSize(27);
  pdf.setTextColor(11, 61, 27);
  pdf.text("CERTIFICATE", CENTER_X, 49.5, { align: "center" });

  // Subtitle with flanking lines
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(11);
  pdf.setTextColor(28, 36, 32);
  pdf.text("OF PARTICIPATION", CENTER_X, 57.5, { align: "center" });
  pdf.setDrawColor(20, 96, 44);
  pdf.setLineWidth(0.35);
  pdf.line(94, 56.2, 121, 56.2);
  pdf.line(176, 56.2, 203, 56.2);

  // Presentation line
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.5);
  pdf.setTextColor(40, 48, 44);
  pdf.text("THIS CERTIFICATE IS PROUDLY PRESENTED TO", CENTER_X, 65.5, { align: "center" });

  // Participant name
  const displayName = participantName.trim() || "Participant";
  pdf.setFont("times", "bold");
  fitTextSize(pdf, displayName, 175, 22, 13);
  pdf.setTextColor(28, 36, 32);
  pdf.text(displayName, CENTER_X, 76.5, { align: "center" });

  // Name underline
  pdf.setDrawColor(63, 74, 69);
  pdf.setLineWidth(0.3);
  pdf.line(76, 79.5, 221, 79.5);

  const cleanTeam = teamName?.trim() ?? "";
  const hasTeam = cleanTeam.length > 0;
  if (hasTeam) {
    pdf.setFont("helvetica", "bold");
    const teamLabel = `Team: ${cleanTeam}`;
    fitTextSize(pdf, teamLabel, 175, 11, 8.5);
    pdf.setTextColor(11, 61, 27);
    pdf.text(teamLabel, CENTER_X, 86.0, { align: "center" });
  }

  // Sport / Talent label + name
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.5);
  pdf.setTextColor(63, 74, 69);
  pdf.text("FOR PARTICIPATING IN", CENTER_X, hasTeam ? 93.5 : 90.0, { align: "center" });

  const displaySport = sportName.trim().toUpperCase();
  pdf.setFont("times", "bold");
  fitTextSize(pdf, displaySport, 185, hasTeam ? 18 : 20, 12);
  pdf.setTextColor(20, 96, 44);
  pdf.text(displaySport, CENTER_X, hasTeam ? 102.0 : 99.5, { align: "center" });

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(39, 39, 42);
  pdf.text("At the AvenPro Universal Sports & Talent Competition.", CENTER_X, hasTeam ? 109.0 : 107.5, { align: "center" });

  // Autofilled date above the left DATE line (authorized signature on the right stays blank)
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  pdf.setTextColor(28, 36, 32);
  pdf.text(dateText, 64.1, 122.5, { align: "center" });
}

/** Downloads a single-page or multi-page (all team members) AvenPro Certificate of Participation PDF. */
export async function downloadCertificatesPdf(
  registration: Registration,
  { eventDate, memberName }: { eventDate?: string; memberName?: string } = {},
) {
  const bgDataUrl = await loadBackground();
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
    drawPage(pdf, bgDataUrl, {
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
