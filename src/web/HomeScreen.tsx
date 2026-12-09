import { LandingIntro, LandingOutro, LandingPage } from "./landing/LandingPage";
import { SampleStory } from "./tree-editor/SampleStory";

/** Home: the landing page's words inside the Sample's card. */
export const HomeScreen = () => (
  <LandingPage sample={<SampleStory intro={<LandingIntro />} outro={<LandingOutro />} />} />
);
