import { cost, openai, resolveModel } from "@/lib/providers";

async function main() {
  const provider = openai();
  const model = "gpt-6-luna";

  const used = await provider.stream(
    { model, prompt: "Say hello in one short sentence." },
    (text) => process.stdout.write(text),
  );

  const dollars = cost(resolveModel(provider, model), used);
  console.log(
    `\n\n${used.input} in, ${used.output} out, $${dollars.toFixed(6)}`,
  );
}

main();
