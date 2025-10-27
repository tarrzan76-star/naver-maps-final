// index.ts — 클라이언트(브라우저)에서 실행되는 코드

// 데이터 타입(필요에 맞게 수정 가능)
export type Item = {
  id: string;
  name: string;
  category?: string;
  tags?: string[];
  // 여기에 latitude/longitude 등 필요한 필드를 추가하세요
  [key: string]: any;
};

type Manifest = {
  files: string[];   // "data/xxx.json" 상대경로 목록
  version?: string;  // 선택: 캐시 무효화/버전 표기
};

// 배포/프리뷰 어디서든 동작하도록 호스트에 의존하지 않는 상대경로 사용
const MANIFEST_URL = "/data/manifest.json";

// 간단한 fetch 유틸
async function fetchJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-cache" }); // 최신으로 받고 싶으면 no-cache
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.json() as Promise<T>;
}

// 매니페스트 로드
export async function loadManifest(): Promise<Manifest> {
  return fetchJSON<Manifest>(MANIFEST_URL);
}

// 여러 JSON 병렬 로드 후 하나의 배열로 합치기
export async function loadAllData(): Promise<Item[]> {
  const manifest = await loadManifest();

  // 캐시 무효화를 위해 manifest.version을 쿼리에 붙이는 방법(선택)
  const v = manifest.version ? `?v=${encodeURIComponent(manifest.version)}` : "";

  const datasets = await Promise.all(
    manifest.files.map((path) => fetchJSON<Item[]>(`/${path}${v}`))
  );

  // 각 파일이 배열이라고 가정. 파일마다 스키마가 다르면 여기서 변환/정규화
  return datasets.flat();
}

// 아주 단순한 포함 검색(name/category/tags)
export function search(items: Item[], q: string): Item[] {
  const needle = q.trim().toLowerCase();
  if (!needle) return items;

  return items.filter((it) => {
    const inName = it.name?.toLowerCase().includes(needle);
    const inCategory = it.category?.toLowerCase().includes(needle);
    const inTags = Array.isArray(it.tags)
      ? it.tags.some((t) => t?.toLowerCase().includes(needle))
      : false;
    return !!(inName || inCategory || inTags);
  });
}

// 데모: 페이지 로드 시 데이터 불러와 검색 박스에 연결
// HTML에 아래 요소들이 있다고 가정합니다.
// <input id="q" placeholder="검색어" />
// <pre id="out"></pre>
async function main() {
  try {
    const all = await loadAllData();

    // UI가 없다면 여기서 콘솔로 확인 가능
    // console.log("Loaded items:", all);

    // 검색 박스 연동(있을 때만)
    const qInput = document.getElementById("q") as HTMLInputElement | null;
    const out = document.getElementById("out") as HTMLPreElement | null;

    function render(list: Item[]) {
      if (out) out.textContent = JSON.stringify(list, null, 2);
    }

    // 초기 렌더
    render(all);

    if (qInput) {
      qInput.addEventListener("input", () => {
        const result = search(all, qInput.value);
        render(result);
      });
    }
  } catch (err) {
    console.error(err);
    alert(`데이터 로딩 실패: ${(err as Error).message}`);
  }
}

// 브라우저에서만 실행
if (typeof window !== "undefined") {
  // DOM이 준비되면 시작
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", main);
  } else {
    main();
  }
}
