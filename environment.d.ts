import type * as CSS from "csstype";

declare module "csstype" {
  interface Properties {
    // Add a CSS Custom Property
    "--level"?: number;
    "--show-centerline"?: number;
  }
}
