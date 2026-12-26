/** Writes the demo as one file that opens without a server: `bun examples/ui/build.ts demo.html`. */
const target = Bun.argv[2] ?? "demo.html";
const result = await Bun.build({ entrypoints: [`${import.meta.dir}/main.tsx`], target: "browser", minify: true });
const script = (await result.outputs[0]!.text()).replaceAll("</script", "<\\/script");
const styles = await Bun.file(`${import.meta.dir}/looks.css`).text();

await Bun.write(target, `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Unstyled Harpy components</title>
    <meta name="viewport" content="width=device-width" />
    <style>
${styles}</style>
  </head>
  <body>
    <main></main>
    <script type="module">${script}</script>
  </body>
</html>
`);
