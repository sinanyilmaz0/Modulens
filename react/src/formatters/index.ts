import type { OutputFormat } from "./types";
import type { Formatter } from "./types";
import { JsonFormatter } from "./json-formatter";
import { HtmlReportFormatter } from "./html/html-report-formatter";

export type { OutputFormat, Formatter } from "./types";
export { JsonFormatter } from "./json-formatter";
export { HtmlReportFormatter } from "./html/html-report-formatter";

export function getFormatter(format: OutputFormat): Formatter {
  switch (format) {
    case "json":
      return new JsonFormatter();
    case "html":
      return new HtmlReportFormatter();
    default:
      return new HtmlReportFormatter();
  }
}

