'use client';

import NewNewsletterComponent from '../../components/admin/NewNewsletter.jsx';

const EditNewsletter = ({ newsletterId }) => {
  return (
    <section
      id="dashboard-edit-newsletter"
      className="flex flex-col items-center h-full mt-20 gap-4 px-4"
    >
      <h1 className="max-w-screen-xl w-full border-b-2 border-accent text-4xl font-bold text-center pb-4">
        Edit Newsletter
      </h1>
      <NewNewsletterComponent newsletterId={newsletterId} />
    </section>
  );
};

export default EditNewsletter;
