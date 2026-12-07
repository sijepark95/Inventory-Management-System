/**
 * Automatic Unique Employee ID & PIN generator for Staff Registry.
 * Matches the workspace's existing ID convention (e.g. "101", "102", ... "139",
 * or prefixed codes like "EMP-001") while guaranteeing zero collisions.
 */

export function generateNextUniqueEmployeeId(
  existingEmployees: Array<{ employeeCode?: string | null }>,
  extraUsedCodes?: Iterable<string>
): string {
  const usedLower = new Set<string>();
  const rawCodes: string[] = [];

  for (const emp of existingEmployees) {
    const code = (emp.employeeCode || "").trim();
    if (code) {
      usedLower.add(code.toLowerCase());
      rawCodes.push(code);
    }
  }

  if (extraUsedCodes) {
    for (const extra of extraUsedCodes) {
      const code = (extra || "").trim();
      if (code) {
        usedLower.add(code.toLowerCase());
        rawCodes.push(code);
      }
    }
  }

  let pureNumericCount = 0;
  let maxPureNumeric = 100; // Default starting sequence: 101, 102, ...

  const prefixStats = new Map<
    string,
    { count: number; maxNum: number; padWidth: number }
  >();

  for (const code of rawCodes) {
    if (/^\d+$/.test(code)) {
      pureNumericCount += 1;
      const num = parseInt(code, 10);
      if (Number.isFinite(num) && num > maxPureNumeric) {
        maxPureNumeric = num;
      }
      continue;
    }

    const prefixMatch = code.match(/^([A-Za-z]+[-_]?)(\d+)$/);
    if (prefixMatch) {
      const prefix = prefixMatch[1];
      const digits = prefixMatch[2];
      const num = parseInt(digits, 10);
      const existing = prefixStats.get(prefix) || {
        count: 0,
        maxNum: 0,
        padWidth: digits.length,
      };
      existing.count += 1;
      if (Number.isFinite(num) && num > existing.maxNum) {
        existing.maxNum = num;
      }
      if (digits.length > existing.padWidth) {
        existing.padWidth = digits.length;
      }
      prefixStats.set(prefix, existing);
    }
  }

  // Pick dominant prefix if the workspace primarily uses prefixed codes (e.g. EMP-001)
  let topPrefix: string | null = null;
  let topPrefixStat: { count: number; maxNum: number; padWidth: number } | null =
    null;

  for (const [prefix, stat] of prefixStats.entries()) {
    if (!topPrefixStat || stat.count > topPrefixStat.count) {
      topPrefix = prefix;
      topPrefixStat = stat;
    }
  }

  if (topPrefix && topPrefixStat && topPrefixStat.count > pureNumericCount) {
    const padWidth = Math.max(3, topPrefixStat.padWidth);
    let nextNum = topPrefixStat.maxNum + 1;
    let candidate = `${topPrefix}${String(nextNum).padStart(padWidth, "0")}`;
    while (usedLower.has(candidate.toLowerCase())) {
      nextNum += 1;
      candidate = `${topPrefix}${String(nextNum).padStart(padWidth, "0")}`;
    }
    return candidate;
  }

  // Default / standard numeric sequence (e.g., 101, 102, ..., 139)
  let nextNum = Math.max(100, maxPureNumeric) + 1;
  let candidate = String(nextNum);
  while (usedLower.has(candidate.toLowerCase())) {
    nextNum += 1;
    candidate = String(nextNum);
  }
  return candidate;
}

/**
 * Derives a default 4-digit Time Clock PIN from an employee ID (e.g. "139" -> "0139").
 */
export function deriveDefaultPinFromEmployeeId(employeeCode: string): string {
  const digits = (employeeCode || "").replace(/\D/g, "");
  if (!digits) return "0101";
  if (digits.length >= 4) return digits.slice(-4);
  return digits.padStart(4, "0");
}
