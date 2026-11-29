import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ params }) => {
  return {
    tag: params.tag,
    title: `Posts tagged #${params.tag} - Francis Dominic Fajardo`,
    description: `A collection of blog posts tagged with #${params.tag}.`,
    ogType: "website"
  };
};
