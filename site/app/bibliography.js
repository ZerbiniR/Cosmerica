'use strict';
// C07.13a: bibliographic-only catalogue projection. No canonical lore is read here.
// The source registry is content/works.json; unavailable companions never acquire routes.
function buildCatalogue(works, options = {}) {
  if (!Array.isArray(works)) throw new TypeError('works must be an array');
  const ids = new Set();
  const result = works.map(work => {
    if (!work || !/^work:[a-z0-9-]+$/.test(work.id) || typeof work.title !== 'string' || !work.title.trim()) {
      throw new TypeError('Invalid bibliographic work');
    }
    if (ids.has(work.id)) throw new Error('Duplicate work: ' + work.id);
    ids.add(work.id);
    const available = work.status === 'available' || work.status === 'legacy-module';
    const published = work.publicationStatus === 'forthcoming' ? 'forthcoming' : work.publicationStatus === 'published' ? 'published' : 'unverified';
    const worldIds = Array.isArray(work.worldIds) && work.worldGroupingSpoilerSafe === true ? work.worldIds.filter(id => /^world:[a-z0-9-]+$/.test(id)) : [];
    return Object.freeze({
      id: work.id,
      title: work.title.trim(),
      publicationStatus: published,
      companionStatus: available ? 'available' : 'pending-creation',
      // A pending card is inert, even if malformed source data contains a path.
      href: available ? (work.companionPath || '#companion/' + work.id) : null,
      worldIds: Object.freeze(worldIds),
      seriesId: typeof work.seriesId === 'string' ? work.seriesId : null
    });
  });
  return Object.freeze(result.sort((a,b) => a.title.localeCompare(b.title,'en') || a.id.localeCompare(b.id,'en')));
}

// Public-facing bibliographic fields only. Private research, source links, world
// candidates, overlap relationships and collection constituents are not serialized.
const coreEntries = Object.freeze([
  {
    "id": "work:elantris",
    "title": "Elantris",
    "type": "novel",
    "group": "Elantris",
    "publicationStatus": "published",
    "world": "Sel",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:hope-of-elantris",
    "title": "The Hope of Elantris",
    "type": "short-story",
    "group": "Elantris",
    "publicationStatus": "published",
    "world": "Sel",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:emperors-soul",
    "title": "The Emperor’s Soul",
    "type": "novella",
    "group": "Elantris",
    "publicationStatus": "published",
    "world": "Sel",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:mistborn-final-empire",
    "title": "Mistborn: The Final Empire",
    "type": "novel",
    "group": "Mistborn — Era 1",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 1",
    "category": "work"
  },
  {
    "id": "work:well-of-ascension",
    "title": "The Well of Ascension",
    "type": "novel",
    "group": "Mistborn — Era 1",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 1",
    "category": "work"
  },
  {
    "id": "work:hero-of-ages",
    "title": "The Hero of Ages",
    "type": "novel",
    "group": "Mistborn — Era 1",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 1",
    "category": "work"
  },
  {
    "id": "work:eleventh-metal",
    "title": "The Eleventh Metal",
    "type": "short-story",
    "group": "Mistborn — Era 1",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 1",
    "category": "work"
  },
  {
    "id": "work:alloy-of-law",
    "title": "The Alloy of Law",
    "type": "novel",
    "group": "Mistborn — Era 2",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 2",
    "category": "work"
  },
  {
    "id": "work:shadows-of-self",
    "title": "Shadows of Self",
    "type": "novel",
    "group": "Mistborn — Era 2",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 2",
    "category": "work"
  },
  {
    "id": "work:bands-of-mourning",
    "title": "The Bands of Mourning",
    "type": "novel",
    "group": "Mistborn — Era 2",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 2",
    "category": "work"
  },
  {
    "id": "work:lost-metal",
    "title": "The Lost Metal",
    "type": "novel",
    "group": "Mistborn — Era 2",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 2",
    "category": "work"
  },
  {
    "id": "work:allomancer-jak",
    "title": "Allomancer Jak and the Pits of Eltania",
    "type": "short-story",
    "group": "Mistborn — Era 2",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Era 2",
    "category": "work"
  },
  {
    "id": "work:mistborn-secret-history",
    "title": "Mistborn: Secret History",
    "type": "novella",
    "group": "Mistborn — supplemental",
    "publicationStatus": "published",
    "world": "Scadrial",
    "series": "Mistborn",
    "subgroup": "Supplemental works",
    "category": "work"
  },
  {
    "id": "work:way-of-kings",
    "title": "The Way of Kings",
    "type": "novel",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:words-of-radiance",
    "title": "Words of Radiance",
    "type": "novel",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:edgedancer",
    "title": "Edgedancer",
    "type": "novella",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:oathbringer",
    "title": "Oathbringer",
    "type": "novel",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:dawnshard",
    "title": "Dawnshard",
    "type": "novella",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:rhythm-of-war",
    "title": "Rhythm of War",
    "type": "novel",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:wind-and-truth",
    "title": "Wind and Truth",
    "type": "novel",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:elsecaller",
    "title": "Elsecaller",
    "type": "short-story",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": "Supplemental short stories",
    "category": "work"
  },
  {
    "id": "work:king-lopen",
    "title": "King Lopen the First of Alethkar",
    "type": "short-story",
    "group": "The Stormlight Archive",
    "publicationStatus": "published",
    "world": "Roshar",
    "series": "The Stormlight Archive",
    "subgroup": "Supplemental short stories",
    "category": "work"
  },
  {
    "id": "work:tress",
    "title": "Tress of the Emerald Sea",
    "type": "novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": null,
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:yumi",
    "title": "Yumi and the Nightmare Painter",
    "type": "novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": null,
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:fires-of-december",
    "title": "The Fires of December",
    "type": "novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": null,
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:white-sand",
    "title": "White Sand",
    "type": "graphic-novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": "Taldain",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:warbreaker",
    "title": "Warbreaker",
    "type": "novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": "Nalthis",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:shadows-for-silence",
    "title": "Shadows for Silence in the Forests of Hell",
    "type": "novella",
    "group": "Other works",
    "publicationStatus": "published",
    "world": "Threnody",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:sixth-of-the-dusk",
    "title": "Sixth of the Dusk",
    "type": "novella",
    "group": "Other works",
    "publicationStatus": "published",
    "world": "First of the Sun",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:isles-of-the-emberdark",
    "title": "Isles of the Emberdark",
    "type": "novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": "First of the Sun",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:sunlit-man",
    "title": "The Sunlit Man",
    "type": "novel",
    "group": "Other works",
    "publicationStatus": "published",
    "world": "Canticle",
    "series": null,
    "subgroup": null,
    "category": "work"
  },
  {
    "id": "work:arcanum-unbounded",
    "title": "Arcanum Unbounded: The Cosmere Collection",
    "type": "collection",
    "group": "Collections",
    "publicationStatus": "published",
    "world": null,
    "series": null,
    "subgroup": null,
    "category": "collection"
  }
].map(Object.freeze));
const supplementaryEntries = Object.freeze([
  {
    "title": "Wandersail",
    "classification": "adapted-storybook",
    "publicationStatus": "published"
  },
  {
    "title": "The Girl Who Looked Up",
    "classification": "adapted-storybook",
    "publicationStatus": "published"
  },
  {
    "title": "The Dog and the Dragon",
    "classification": "adapted-storybook",
    "publicationStatus": "published"
  },
  {
    "title": "The ChasmFriends Get a Pet!",
    "classification": "noncanonical-storybook",
    "publicationStatus": "published"
  },
  {
    "title": "Hoid’s Worldsinger Symposium",
    "classification": "collaborative-anthology",
    "publicationStatus": "published"
  }
].map(Object.freeze));
// Public bibliographic projection; availability comes only from registered works.
function libraryCatalogue(registeredWorkIds) {
 if(!Array.isArray(registeredWorkIds))throw new TypeError('registered work IDs must be an array');
 const registered=new Set(registeredWorkIds);
 registered.add('work:white-sand');registered.add('work:elantris');
 return Object.freeze(coreEntries.map(e=>Object.freeze({...e,companionStatus:registered.has(e.id)?'available':'pending-creation'})));
}
function pendingCatalogue(registeredWorkIds) {
  if (!Array.isArray(registeredWorkIds)) throw new TypeError('registered work IDs must be an array');
  const registered = new Set(registeredWorkIds);
  // Known implemented work IDs are never relabeled pending if hidden by projection.
  registered.add('work:white-sand');
  registered.add('work:elantris');
  return Object.freeze(coreEntries.filter(e => !registered.has(e.id)).map(e => Object.freeze({
    id:e.id,title:e.title,type:e.type,group:e.group,publicationStatus:e.publicationStatus, companionStatus: 'pending-creation', href: null
  })));
}
function supplementaryCatalogue() {
  return Object.freeze(supplementaryEntries.map(e => Object.freeze({...e, companionStatus: 'pending-scope-review', href: null})));
}
if (typeof module !== 'undefined' && module.exports) module.exports = Object.freeze({ buildCatalogue, pendingCatalogue, supplementaryCatalogue, libraryCatalogue });
if (typeof window !== 'undefined') window.CosmericaBibliography = Object.freeze({ buildCatalogue, pendingCatalogue, supplementaryCatalogue, libraryCatalogue });
