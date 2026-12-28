import { describe, expect, it } from "vitest";
import { BIKES, toSummary } from "@/domain/catalog";
import {
  DEFAULT_QUERY,
  bandOf,
  filterBikes,
  filterSummary,
  isDefaultQuery,
  parseQuery,
  toQueryString,
} from "@/features/catalogue/query";

const bikes = BIKES.map(toSummary);
const withQuery = (patch: Partial<typeof DEFAULT_QUERY>) => ({ ...DEFAULT_QUERY, ...patch });

describe("catalogue query in the URL", () => {
  it("reads defaults from an empty query string", () => {
    expect(parseQuery(new URLSearchParams())).toEqual(DEFAULT_QUERY);
  });

  it("round-trips a full query and drops defaults", () => {
    const q = withQuery({ q: "duke", type: "motorcycle", brand: "ktm", cc: "open", model: "3d", sort: "cc-desc" });
    const parsed = parseQuery(new URLSearchParams(toQueryString(q)));
    expect(parsed).toEqual(q);
    expect(toQueryString(DEFAULT_QUERY)).toBe("");
  });

  it("ignores values it does not recognise", () => {
    const q = parseQuery(new URLSearchParams("type=spaceship&brand=nope&cc=xxl&model=maybe&sort=cheapest"));
    expect(q).toEqual(DEFAULT_QUERY);
  });

  it("knows when filters are at their defaults", () => {
    expect(isDefaultQuery(DEFAULT_QUERY)).toBe(true);
    expect(isDefaultQuery(withQuery({ brand: "vespa" }))).toBe(false);
  });
});

describe("engine size bands", () => {
  it("puts each boundary in exactly one band", () => {
    expect(bandOf(125)).toBe("u125");
    expect(bandOf(126)).toBe("m200");
    expect(bandOf(200)).toBe("m200");
    expect(bandOf(201)).toBe("m400");
    expect(bandOf(400)).toBe("m400");
    expect(bandOf(401)).toBe("open");
    expect(bandOf(1301)).toBe("open");
  });
});

describe("filtering and sorting", () => {
  it("matches brand and model names as riders type them", () => {
    expect(filterBikes(bikes, withQuery({ q: "ktm" })).map((b) => b.slug)).toContain("ktm-200-duke");
    expect(filterBikes(bikes, withQuery({ q: "super duke" })).map((b) => b.slug)).toEqual(["ktm-1290-super-duke-r"]);
    expect(filterBikes(bikes, withQuery({ q: "vespa" })).map((b) => b.slug)).toEqual(["vespa-vxl-125"]);
    expect(filterBikes(bikes, withQuery({ q: "xpulse" })).map((b) => b.slug)).toEqual(["hero-xpulse-200-4v"]);
    expect(filterBikes(bikes, withQuery({ q: "ntorq" })).map((b) => b.slug)).toEqual(["tvs-ntorq-125"]);
    expect(filterBikes(bikes, withQuery({ q: "triumph" })).map((b) => b.slug)).toEqual(["triumph-speed-400"]);
    expect(filterBikes(bikes, withQuery({ q: "aerox" })).map((b) => b.slug)).toEqual(["yamaha-aerox-155"]);
  });

  it("excludes generic un-displaced models from cc band filters", () => {
    const u125 = filterBikes(bikes, withQuery({ cc: "u125" }));
    expect(u125.every((b) => b.cc > 0 && b.cc <= 125)).toBe(true);
    expect(u125.some((b) => b.slug === "open-scooter")).toBe(false);
  });

  it("separates bikes with a mesh from those still waiting for one", () => {
    const ready = filterBikes(bikes, withQuery({ model: "3d" }));
    const pending = filterBikes(bikes, withQuery({ model: "pending" }));
    expect(ready.length).toBeGreaterThan(0);
    expect(pending.length).toBeGreaterThan(0);
    expect(ready.every((b) => b.hasModel)).toBe(true);
    expect(pending.every((b) => !b.hasModel)).toBe(true);
    expect(ready.length + pending.length).toBe(bikes.length);
  });

  it("combines filters instead of widening them", () => {
    expect(filterBikes(bikes, withQuery({ type: "scooter", brand: "vespa" })).map((b) => b.slug)).toEqual(["vespa-vxl-125"]);
    expect(filterBikes(bikes, withQuery({ type: "motorcycle", brand: "vespa" }))).toEqual([]);
  });

  it("returns nothing for a query that matches nothing", () => {
    expect(filterBikes(bikes, withQuery({ q: "zzzz" }))).toEqual([]);
  });

  it("sorts by displacement with name as the tie-break", () => {
    const asc = filterBikes(bikes, withQuery({ sort: "cc-asc" })).map((b) => b.cc);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = filterBikes(bikes, withQuery({ sort: "cc-desc" })).map((b) => b.cc);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
  });

  it("does not mutate the array it filters", () => {
    const before = bikes.map((b) => b.slug);
    filterBikes(bikes, withQuery({ sort: "cc-desc" }));
    expect(bikes.map((b) => b.slug)).toEqual(before);
  });
});

describe("empty state copy", () => {
  it("names only the filters that are actually set", () => {
    expect(filterSummary(withQuery({ q: "xyz", brand: "vespa" }))).toEqual(["“xyz”", "Vespa"]);
    expect(filterSummary(DEFAULT_QUERY)).toEqual([]);
  });
});
