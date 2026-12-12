import { Link } from 'react-router';

const linkClass =
  'font-semibold text-blue-700 underline hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold sm:text-4xl">About</h1>

      <section aria-labelledby="what-heading" className="mt-8">
        <h2 id="what-heading" className="text-xl font-semibold">
          What this app is
        </h2>
        <p className="mt-2 text-slate-700">
          Smart Medication Scheduler helps you plan a medication schedule and
          get reminded when each dose is due. You can:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-6 text-slate-700">
          <li>
            add, edit and remove medicines on the{' '}
            <Link to="/medicines" className={linkClass}>
              Medicines
            </Link>{' '}
            page, each with a dose, times and a repeat setting;
          </li>
          <li>
            tick off today’s doses on the{' '}
            <Link to="/today" className={linkClass}>
              Today
            </Link>{' '}
            checklist;
          </li>
          <li>get an on-screen alarm on the Home page when a dose is due.</li>
        </ul>
      </section>

      <section aria-labelledby="learning-heading" className="mt-8">
        <h2 id="learning-heading" className="text-xl font-semibold">
          A learning project
        </h2>
        <p className="mt-2 text-slate-700">
          This app was built as a learning project. It is not a medical device
          and has not been checked by health professionals.
        </p>
      </section>

      <section aria-labelledby="data-heading" className="mt-8">
        <h2 id="data-heading" className="text-xl font-semibold">
          All data is fake
        </h2>
        <p className="mt-2 text-slate-700">
          Only enter made-up example medicines, never real ones. Everything you
          enter is saved in this browser only. It is not sent anywhere, and
          clearing your browser data deletes it.
        </p>
      </section>

      <section
        aria-labelledby="disclaimer-heading"
        className="mt-8 rounded-xl border-2 border-amber-600 bg-amber-50 p-4"
      >
        <h2 id="disclaimer-heading" className="text-xl font-semibold">
          Disclaimer
        </h2>
        <p className="mt-2">
          For education only. Not medical advice. In an emergency, call your
          local emergency number.
        </p>
      </section>
    </div>
  );
}
