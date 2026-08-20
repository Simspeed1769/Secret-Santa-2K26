'use client';

import { motion } from 'motion/react';
import GameHost from '@/components/content/GameHost';
import StoryViewer from '@/components/content/StoryViewer';
import QuizCard from '@/components/content/QuizCard';
import { SPRING } from '@/lib/motion';
import type {
  ChallengePayload,
  DayContent as DayContentType,
  GamePayload,
  InfoPayload,
  QuizPayloadPublic,
  StoryPayloadPublic,
} from '@/lib/types';

/** Aiguillage par type de contenu.
 *  Le quiz est complet ; info, défi et jeu partagent une carte de lecture. Ajouter un
 *  type ne demande qu'un `case` de plus — le schéma Firestore, lui, ne bouge pas. */

export const LIBELLE_TYPE: Record<DayContentType['type'], string> = {
  quiz: 'Quiz',
  game: 'Jeu',
  info: 'Le saviez-vous',
  challenge: 'Défi du jour',
  story: 'La journée',
};

function CarteLecture({
  titre,
  corps,
  action,
  onComplete,
}: {
  titre: string;
  corps: string;
  action: string;
  onComplete: (score: number) => void;
}) {
  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-display text-[27px] leading-tight text-neige">{titre}</h2>
      <p className="text-[15.5px] leading-relaxed text-neige/85">{corps}</p>
      <motion.button
        type="button"
        onClick={() => onComplete(5)}
        whileTap={{ scale: 0.97 }}
        transition={SPRING.micro}
        className="h-[54px] rounded-[14px] bg-linear-to-b from-rouge-clair to-rouge font-semibold text-neige"
      >
        {action}
      </motion.button>
    </div>
  );
}

export default function DayContent({
  content,
  onComplete,
  onQuit,
}: {
  content: DayContentType;
  onComplete: (score: number) => void;
  onQuit: () => void;
}) {
  switch (content.type) {
    case 'quiz':
      // Le quiz interroge le serveur lui-même : il a besoin du numéro du jour.
      return (
        <QuizCard day={content.day} payload={content.payload as QuizPayloadPublic} onComplete={onComplete} />
      );

    case 'info': {
      const payload = content.payload as InfoPayload;
      return (
        <CarteLecture titre={payload.title} corps={payload.body} action="Bien noté" onComplete={onComplete} />
      );
    }

    case 'challenge': {
      const payload = content.payload as ChallengePayload;
      return (
        <CarteLecture titre={payload.title} corps={payload.brief} action="Défi relevé" onComplete={onComplete} />
      );
    }

    case 'game':
      return (
        <GameHost payload={content.payload as GamePayload} onComplete={onComplete} onQuit={onQuit} />
      );

    case 'story':
      // La story interroge le serveur à chaque sondage : elle a besoin du jour.
      return (
        <StoryViewer
          day={content.day}
          payload={content.payload as StoryPayloadPublic}
          onTermine={onComplete}
        />
      );
  }
}
