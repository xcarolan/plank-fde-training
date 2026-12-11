const highlights = [
  {
    title: "Requests, from intake to done",
    body: "A form any employee can use, a list the team works from, and a status on every request.",
  },
  {
    title: "Policies in one place",
    body: "The company's rules as plain documents, each owned by a team, readable by everyone.",
  },
  {
    title: "One console for the teams",
    body: "Operations, finance and support see their open work, by status and by priority, in one place.",
  },
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col justify-center px-6 py-24">
      <div className="mx-auto w-full max-w-[1100px]">
        <section className="max-w-xl">
          <p className="text-sm text-foreground/60">WorkBot</p>
          <h1 className="mt-4 text-5xl leading-[0.95] font-semibold tracking-tighter text-balance">
            The assistant for the teams that keep a company running
          </h1>
          <p className="mt-8 text-lg leading-8 text-foreground/70">
            WorkBot takes in the requests that operations, finance and support
            teams receive, keeps the company&apos;s policies where everyone can
            read them, and gives each team one place to work from.
          </p>
        </section>

        <section className="mt-20 border-t border-foreground/10 pt-10">
          <ul className="grid gap-10 sm:grid-cols-3">
            {highlights.map((item) => (
              <li key={item.title}>
                <h2 className="text-sm font-medium">{item.title}</h2>
                <p className="mt-3 text-xs leading-5 text-foreground/60">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
