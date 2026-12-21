import { parse as parseCsv } from "csv-parse/sync";
import fs from "fs";
import path from "path";

const tableDataCsv = fs.readFileSync(
  path.join(import.meta.dirname, "./_sheetinput.csv"),
);

const tableData = parseCsv(tableDataCsv);

const headings = tableData[1].map((content, index) => {
  if (content == "") {
    return tableData[0][index];
  }
  return content;
});

fs.writeFileSync("_data.json", JSON.stringify([headings,...tableData.slice(2)]))
