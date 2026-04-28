const buildPagePaths = (basePath: string, totalPages: number) =>
  Array.from({ length: totalPages }, (_, index) => `${basePath}/page-${String(index + 1).padStart(2, "0")}.jpg`);

export const houseMenuPdfPages = buildPagePaths("/menu-pdf/jundiai", 22);

export const breweryMenuPdfPages = buildPagePaths("/menu-pdf/brewery", 24);

