import type { Metadata } from "next";
import InteractiveTutorial from "../../components/InteractiveTutorial";

export const metadata: Metadata = {
  title: "Tutorial Interactivo · Beit Avraham",
  description: "Guía interactiva paso a paso para grabar y cargar clases de YouTube, administrar contenidos y estudiar en Beit Avraham."
};

export default function TutorialPage() {
  return <InteractiveTutorial standalone />;
}
