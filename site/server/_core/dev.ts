process.env.NODE_ENV = "development";

import("./index").catch(error => {
  console.error(error);
  process.exit(1);
});

export {};
