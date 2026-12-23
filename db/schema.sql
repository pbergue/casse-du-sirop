create table if not exists joueurs (
  numero           int primary key,
  prenom           text not null,
  equipe           text not null,
  conjoint         text not null,
  description      text not null,
  attributs        jsonb not null,
  token            text not null unique,
  accusation       int references joueurs(numero),
  accusation_etape int
);

alter table joueurs add column if not exists metier text not null default '';
alter table joueurs add column if not exists alibi text not null default '';
-- accusation : pari secret et définitif, avant le procès. vote : vote du procès, modifiable jusqu'au verdict.
alter table joueurs add column if not exists vote int references joueurs(numero);

-- Une seule ligne. voleur, complice et faux sont secrets : ne pas ouvrir cette table pendant la partie.
create table if not exists jeu (
  id           int primary key default 1 check (id = 1),
  etape        int not null default -1,
  gagnants     jsonb not null default '{}',
  ordre        jsonb not null default '[]',
  verification int,
  voleur       int references joueurs(numero),
  complice     int references joueurs(numero),
  faux         int
);

create table if not exists missions_joueurs (
  joueur  int not null references joueurs(numero),
  mission int not null,
  texte   text not null,
  reussie boolean not null default false,
  primary key (joueur, mission)
);

-- Un aperçu de la Cène par joueur et par indice visuel.
create table if not exists apercus (
  joueur   int not null references joueurs(numero),
  position int not null,
  primary key (joueur, position)
);

-- Supabase expose le schéma public par son API. RLS sans aucune policy ferme cet accès ;
-- l'app n'est pas concernée, car elle se connecte avec le rôle propriétaire des tables.
alter table joueurs enable row level security;
alter table jeu enable row level security;
alter table missions_joueurs enable row level security;
alter table apercus enable row level security;
