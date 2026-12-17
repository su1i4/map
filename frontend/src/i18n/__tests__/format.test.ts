import { describe, expect, it } from "vitest";
import { formatDate, formatKyrgyz } from "../format";

const d = new Date(Date.UTC(2027, 0, 23, 9, 5));

describe("формат дат", () => {
  it("кыргызский без Intl", () => {
    expect(formatKyrgyz(d, "date", true)).toBe("23.01.2027");
    expect(formatKyrgyz(d, "dayMonth", true)).toBe("23-январь");
    expect(formatKyrgyz(d, "long", true)).toBe("2027-ж., 23-январь");
    expect(formatKyrgyz(d, "dayMonthShort", true)).toBe("23-янв.");
    expect(formatKyrgyz(d, "time", true)).toBe("09:05");
  });
  it("русский и английский через Intl", () => {
    expect(formatDate(d, "ru", "dayMonth", true)).toBe("23 января");
    expect(formatDate(d, "en", "dayMonth", true)).toBe("23 January");
    expect(formatDate(d, "ru", "date", true)).toBe("23.01.2027");
  });
  it("кыргызский всегда по-кыргызски", () => {
    expect(formatDate(d, "ky", "dayMonth", true)).toBe("23-январь");
  });
});
