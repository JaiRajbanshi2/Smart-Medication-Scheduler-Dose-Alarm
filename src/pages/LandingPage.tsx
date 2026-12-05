import Scheduler from '../scheduler/Scheduler';

const APP_NAME = 'Smart Medication Scheduler';

const features = [
  {
    title: 'Plan your doses',
    description:
      'Add each medication with its dose and times, and see your whole day at a glance.',
  },
  {
    title: 'Get dose alarms',
    description:
      'Receive a reminder when a dose is due, so it is easier to stay on schedule.',
  },
  {
    title: 'Track what you took',
    description:
      'Mark doses as taken or skipped and see what is left for today.',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:shadow"
      >
        Skip to main content
      </a>

      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            {APP_NAME}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-700">
            A simple way to plan your medication schedule and get reminded when
            each dose is due.
          </p>
          <a
            href="#scheduler"
            className="mt-8 inline-block rounded-lg bg-blue-700 px-6 py-3 text-base font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Get started
          </a>
        </section>

        <section
          aria-labelledby="features-heading"
          className="bg-slate-50 px-4 py-16 sm:px-6"
        >
          <div className="mx-auto max-w-5xl">
            <h2
              id="features-heading"
              className="text-center text-2xl font-bold sm:text-3xl"
            >
              Features
            </h2>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <li
                  key={feature.title}
                  className="rounded-xl border border-slate-200 bg-white p-6"
                >
                  <h3 className="text-lg font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-slate-700">{feature.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="scheduler"
          aria-labelledby="scheduler-heading"
          className="scroll-mt-4 px-4 py-16 sm:px-6"
        >
          <Scheduler />
        </section>
      </main>

      <footer className="border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-700 sm:px-6">
        <p>
          For education only. Not medical advice. In an emergency, call your
          local emergency number.
        </p>
      </footer>
    </div>
  );
}
