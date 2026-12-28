import { getTodayDateInSaoPaulo } from "@/lib/date";

describe("getTodayDateInSaoPaulo", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("retorna a data de hoje em São Paulo como meia-noite UTC", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-28T13:30:00.000Z"));

    expect(getTodayDateInSaoPaulo(new Date()).toISOString()).toBe(
      "2026-12-28T00:00:00.000Z",
    );
  });

  it("considera a virada do dia no fuso de São Paulo (UTC-3)", () => {
    // 02:30 UTC ainda é 23:30 do dia anterior em São Paulo.
    jest.useFakeTimers().setSystemTime(new Date("2026-12-28T02:30:00.000Z"));

    expect(getTodayDateInSaoPaulo(new Date()).toISOString()).toBe(
      "2026-12-27T00:00:00.000Z",
    );
  });
});
