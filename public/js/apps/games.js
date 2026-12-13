(function () {
  'use strict';

  window.AetherApps = window.AetherApps || {};

  const SCORES_KEY = 'aether_os_game_scores';
  const FAVS_KEY = 'aether_os_game_favs';
  const RECENT_KEY = 'aether_os_recent_games';
  const CUSTOM_KEY = 'aether_os_custom_games';

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // ignore storage errors
    }
  }

  function getBestScore(gameId) {
    const scores = readJson(SCORES_KEY, {});
    return Number(scores[gameId] || 0);
  }

  function saveBestScore(gameId, score) {
    const scores = readJson(SCORES_KEY, {});
    const prev = Number(scores[gameId] || 0);
    if (score > prev) {
      scores[gameId] = score;
      writeJson(SCORES_KEY, scores);
      return score;
    }
    return prev;
  }

  function toProxyUrl(realUrl) {
    try {
      const u = new URL(realUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return realUrl;
      return `/p/${u.protocol.slice(0, -1)}/${u.host}${u.pathname}${u.search}${u.hash}`;
    } catch {
      return realUrl;
    }
  }

  const WEB_GAMES = [
    // Classroom Classics (Classroom Resources Favorites)
    {
      id: 'web-slope',
      type: 'web',
      name: 'Slope',
      category: 'Classroom Classics',
      icon: '&#x1F7E2;',
      art: 'linear-gradient(135deg, #064e3b 0%, #10b981 55%, #22d3ee 100%)',
      url: 'https://slope-unblocked-10x.github.io/',
      useProxy: false,
      desc: 'Classic high-speed 3D neon ball runner down crumbling cyber slopes.',
    },
    {
      id: 'web-retrobowl',
      type: 'web',
      name: 'Retro Bowl',
      category: 'Classroom Classics',
      icon: '&#x1F3C8;',
      art: 'linear-gradient(135deg, #7c2d12 0%, #d97706 55%, #fde047 100%)',
      url: 'https://falloutscript.github.io/Retrobowl/',
      useProxy: false,
      desc: 'Build a championship football franchise and call every play in retro pixel style.',
    },
    {
      id: 'web-drivemad',
      type: 'web',
      name: 'Drive Mad',
      category: 'Classroom Classics',
      icon: '&#x1F699;',
      art: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 55%, #f59e0b 100%)',
      url: 'https://ducky443747.github.io/games/DriveMad/webapp/',
      useProxy: false,
      desc: 'Fancade physics stunt driving across precarious bridges, ramps, and obstacles.',
    },
    {
      id: 'web-snowrider3d',
      type: 'web',
      name: 'Snow Rider 3D',
      category: 'Classroom Classics',
      icon: '&#x1F6F7;',
      art: 'linear-gradient(135deg, #0c4a6e 0%, #38bdf8 55%, #f8fafc 100%)',
      url: 'https://snow-rider-3d.github.io/',
      useProxy: false,
      desc: '3D alpine sledding — weave past pine trees, boulders, and snowmen.',
    },
    {
      id: 'web-ovo',
      type: 'web',
      name: 'OvO',
      category: 'Classroom Classics',
      icon: '&#x1F3C3;',
      art: 'linear-gradient(135deg, #111827 0%, #374151 55%, #22d3ee 100%)',
      url: 'https://ovo-classic.github.io/',
      useProxy: false,
      desc: 'Precision parkour stickman platformer built for fast wall-jumps and speedruns.',
    },
    {
      id: 'web-driftboss',
      type: 'web',
      name: 'Drift Boss',
      category: 'Classroom Classics',
      icon: '&#x1F698;',
      art: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #f472b6 100%)',
      url: 'https://www.crazygames.com/game/drift-boss',
      useProxy: true,
      desc: 'One-button endless drifting around sharp 90-degree sky platforms.',
    },
    {
      id: 'web-motox3m',
      type: 'web',
      name: 'Moto X3M',
      category: 'Classroom Classics',
      icon: '&#x1F3CD;&#xFE0F;',
      art: 'linear-gradient(135deg, #991b1b 0%, #ea580c 55%, #facc15 100%)',
      url: 'https://www.crazygames.com/game/moto-x3m',
      useProxy: true,
      desc: 'Dirt-bike stunt trials with explosive loops, flips, and timed levels.',
    },
    {
      id: 'web-stickmanhook',
      type: 'web',
      name: 'Stickman Hook',
      category: 'Classroom Classics',
      icon: '&#x1FA9D;',
      art: 'linear-gradient(135deg, #1e1b4b 0%, #6d28d9 55%, #ec4899 100%)',
      url: 'https://poki.com/en/g/stickman-hook',
      useProxy: true,
      desc: 'Grapple and swing cleanly across acrobatic ragdoll obstacle courses.',
    },
    {
      id: 'web-subwaysurfers',
      type: 'web',
      name: 'Subway Surfers',
      category: 'Classroom Classics',
      icon: '&#x1F687;',
      art: 'linear-gradient(135deg, #0369a1 0%, #0ea5e9 55%, #facc15 100%)',
      url: 'https://poki.com/en/g/subway-surfers',
      useProxy: true,
      desc: 'Dash between oncoming trains and ride hoverboards in HTML5.',
    },
    {
      id: 'web-templerun2',
      type: 'web',
      name: 'Temple Run 2',
      category: 'Classroom Classics',
      icon: '&#x1F3DB;&#xFE0F;',
      art: 'linear-gradient(135deg, #14532d 0%, #15803d 55%, #eab308 100%)',
      url: 'https://poki.com/en/g/temple-run-2',
      useProxy: true,
      desc: 'Sprint through cliffs, zip lines, and ancient ruins in 3D.',
    },
    {
      id: 'web-tunnelrush',
      type: 'web',
      name: 'Tunnel Rush',
      category: 'Classroom Classics',
      icon: '&#x1F300;',
      art: 'linear-gradient(135deg, #312e81 0%, #ec4899 55%, #06b6d4 100%)',
      url: 'https://poki.com/en/g/tunnel-rush',
      useProxy: true,
      desc: 'First-person kaleidoscopic 3D tunnel dodger with 2-player mode.',
    },
    {
      id: 'web-run3',
      type: 'web',
      name: 'Run 3',
      category: 'Classroom Classics',
      icon: '&#x1F47D;',
      art: 'linear-gradient(135deg, #0f172a 0%, #4338ca 55%, #a855f7 100%)',
      url: 'https://www.coolmathgames.com/0-run-3',
      useProxy: true,
      desc: 'Iconic zero-gravity space tunnel runner with dozens of unlockable runners.',
    },
    {
      id: 'web-crossyroad',
      type: 'web',
      name: 'Crossy Road',
      category: 'Classroom Classics',
      icon: '&#x1F414;',
      art: 'linear-gradient(135deg, #047857 0%, #22c55e 55%, #38bdf8 100%)',
      url: 'https://poki.com/en/g/crossy-road',
      useProxy: true,
      desc: 'Hop across endless highways, rivers, and train tracks.',
    },
    {
      id: 'web-monkeymart',
      type: 'web',
      name: 'Monkey Mart',
      category: 'Classroom Classics',
      icon: '&#x1F412;',
      art: 'linear-gradient(135deg, #854d0e 0%, #eab308 55%, #22c55e 100%)',
      url: 'https://poki.com/en/g/monkey-mart',
      useProxy: true,
      desc: 'Stock aisles, hire assistants, and expand your busy supermarket.',
    },
    {
      id: 'web-tinyfishing',
      type: 'web',
      name: 'Tiny Fishing',
      category: 'Classroom Classics',
      icon: '&#x1F3A3;',
      art: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #2dd4bf 100%)',
      url: 'https://www.crazygames.com/game/tiny-fishing',
      useProxy: true,
      desc: 'Cast deeper, reel in rare legendary fish, and upgrade your tackle.',
    },
    {
      id: 'web-eggycar',
      type: 'web',
      name: 'Eggy Car',
      category: 'Classroom Classics',
      icon: '&#x1F95A;',
      art: 'linear-gradient(135deg, #713f12 0%, #ca8a04 55%, #fde047 100%)',
      url: 'https://www.coolmathgames.com/0-eggy-car',
      useProxy: true,
      desc: 'Balance a fragile egg in your car over steep hills without cracking it.',
    },
    {
      id: 'web-bitlife',
      type: 'web',
      name: 'BitLife',
      category: 'Classroom Classics',
      icon: '&#x1F9EC;',
      art: 'linear-gradient(135deg, #7f1d1d 0%, #ef4444 55%, #f59e0b 100%)',
      url: 'https://www.crazygames.com/game/bitlife-life-simulator',
      useProxy: true,
      desc: 'Interactive text life simulator packed with wild choices and careers.',
    },
    {
      id: 'web-fireboywatergirl',
      type: 'web',
      name: 'Fireboy & Watergirl',
      category: 'Classroom Classics',
      icon: '&#x1F525;',
      art: 'linear-gradient(135deg, #7c2d12 0%, #ef4444 50%, #0ea5e9 100%)',
      url: 'https://www.coolmathgames.com/0-fireboy-and-watergirl-in-the-forest-temple',
      useProxy: true,
      desc: 'Classic co-op elemental puzzle platformer inside the Forest Temple.',
    },
    {
      id: 'web-geometrydash',
      type: 'web',
      name: 'Geometry Vibes',
      category: 'Classroom Classics',
      icon: '&#x1F53A;',
      art: 'linear-gradient(135deg, #1e1b4b 0%, #0284c7 55%, #22d3ee 100%)',
      url: 'https://www.crazygames.com/game/geometry-vibes',
      useProxy: true,
      desc: 'Rhythm wave & spike-dodging challenge inspired by Geometry Dash.',
    },
    {
      id: 'web-doodlejump',
      type: 'web',
      name: 'Doodle Jump',
      category: 'Classroom Classics',
      icon: '&#x1F998;',
      art: 'linear-gradient(135deg, #365314 0%, #65a30d 55%, #bef264 100%)',
      url: 'https://poki.com/en/g/doodle-jump',
      useProxy: true,
      desc: 'Spring infinitely upward from platform to platform avoiding monsters.',
    },
    {
      id: 'web-cuttherope',
      type: 'web',
      name: 'Cut the Rope',
      category: 'Classroom Classics',
      icon: '&#x1F36C;',
      art: 'linear-gradient(135deg, #065f46 0%, #16a34a 55%, #facc15 100%)',
      url: 'https://poki.com/en/g/cut-the-rope',
      useProxy: true,
      desc: 'Physics candy puzzle — snip ropes cleanly to feed Om Nom.',
    },
    {
      id: 'web-chromedino',
      type: 'web',
      name: 'Chrome Dino Run',
      category: 'Classroom Classics',
      icon: '&#x1F996;',
      art: 'linear-gradient(135deg, #18181b 0%, #52525b 55%, #e4e4e7 100%)',
      url: 'https://chromedino.com/',
      useProxy: false,
      desc: 'The iconic desert T-Rex jumper with day/night speed ramps.',
    },

    // Sports & 2-Player
    {
      id: 'web-basketballstars',
      type: 'web',
      name: 'Basketball Stars',
      category: 'Sports & 2-Player',
      icon: '&#x1F3C0;',
      art: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 55%, #facc15 100%)',
      url: 'https://www.crazygames.com/game/basketball-stars-2019',
      useProxy: true,
      desc: 'Fast 1v1 and 2v2 arcade streetball with supershots and blocks.',
    },
    {
      id: 'web-basketrandom',
      type: 'web',
      name: 'Basket Random',
      category: 'Sports & 2-Player',
      icon: '&#x1F3C6;',
      art: 'linear-gradient(135deg, #9a3412 0%, #f97316 55%, #38bdf8 100%)',
      url: 'https://www.crazygames.com/game/basket-random',
      useProxy: true,
      desc: 'Chaotic one-button ragdoll basketball on changing physics courts.',
    },
    {
      id: 'web-soccerrandom',
      type: 'web',
      name: 'Soccer Random',
      category: 'Sports & 2-Player',
      icon: '&#x26BD;',
      art: 'linear-gradient(135deg, #065f46 0%, #22c55e 55%, #f8fafc 100%)',
      url: 'https://www.crazygames.com/game/soccer-random',
      useProxy: true,
      desc: 'Hilarious 2-player ragdoll soccer with beach, ice, and giant balls.',
    },
    {
      id: 'web-volleyballrandom',
      type: 'web',
      name: 'Volleyball Random',
      category: 'Sports & 2-Player',
      icon: '&#x1F3D0;',
      art: 'linear-gradient(135deg, #0369a1 0%, #f59e0b 55%, #fef08a 100%)',
      url: 'https://www.crazygames.com/game/volleyball-random',
      useProxy: true,
      desc: 'Two-button physics volleyball Chaos with solo or 2-player matches.',
    },
    {
      id: 'web-boxingrandom',
      type: 'web',
      name: 'Boxing Random',
      category: 'Sports & 2-Player',
      icon: '&#x1F94A;',
      art: 'linear-gradient(135deg, #7f1d1d 0%, #ef4444 55%, #fbbf24 100%)',
      url: 'https://www.crazygames.com/game/boxing-random',
      useProxy: true,
      desc: 'Spring-loaded ragdoll boxing rounds with shifting arenas.',
    },
    {
      id: 'web-rooftopsnipers',
      type: 'web',
      name: 'Rooftop Snipers',
      category: 'Sports & 2-Player',
      icon: '&#x1F3AF;',
      art: 'linear-gradient(135deg, #1e293b 0%, #dc2626 55%, #f97316 100%)',
      url: 'https://www.crazygames.com/game/rooftop-snipers',
      useProxy: true,
      desc: 'Two-button pixel duel to knock rivals off skyscraper rooftops.',
    },
    {
      id: 'web-getawayshootout',
      type: 'web',
      name: 'Getaway Shootout',
      category: 'Sports & 2-Player',
      icon: '&#x1F681;',
      art: 'linear-gradient(135deg, #312e81 0%, #6366f1 55%, #f43f5e 100%)',
      url: 'https://www.crazygames.com/game/getaway-shootout',
      useProxy: true,
      desc: 'Physics race-and-brawl to be first inside the getaway chopper.',
    },
    {
      id: 'web-retrobowlcollege',
      type: 'web',
      name: 'Retro Bowl College',
      category: 'Sports & 2-Player',
      icon: '&#x1F3DF;&#xFE0F;',
      art: 'linear-gradient(135deg, #1e3a8a 0%, #b45309 55%, #fde047 100%)',
      url: 'https://poki.com/en/g/retro-bowl-college',
      useProxy: true,
      desc: 'Scout freshmen, manage GPA, and chase the college championship.',
    },
    {
      id: 'web-footballlegends',
      type: 'web',
      name: 'Football Legends',
      category: 'Sports & 2-Player',
      icon: '&#x1F945;',
      art: 'linear-gradient(135deg, #064e3b 0%, #16a34a 55%, #38bdf8 100%)',
      url: 'https://www.crazygames.com/game/football-legends-2021',
      useProxy: true,
      desc: 'Big-head arcade soccer tournament for 1 or 2 players on one screen.',
    },
    {
      id: 'web-8ballpool',
      type: 'web',
      name: '8 Ball Billiards Classic',
      category: 'Sports & 2-Player',
      icon: '&#x1F3B1;',
      art: 'linear-gradient(135deg, #064e3b 0%, #047857 55%, #111827 100%)',
      url: 'https://www.crazygames.com/game/8-ball-billiards-classic',
      useProxy: true,
      desc: 'Smooth cue-physics pool against AI or a local friend.',
    },

    // 3D & Racing
    {
      id: 'web-polytrack',
      type: 'web',
      name: 'PolyTrack',
      category: '3D & Racing',
      icon: '&#x1F3CE;&#xFE0F;',
      art: 'linear-gradient(135deg, #1d4ed8 0%, #0284c7 55%, #22d3ee 100%)',
      url: 'https://polytrack.gg/',
      useProxy: false,
      desc: 'Low-poly 3D time-trial racing with loops, jumps, and track editor.',
    },
    {
      id: 'web-slowroads',
      type: 'web',
      name: 'Slow Roads',
      category: '3D & Racing',
      icon: '&#x1F697;',
      art: 'linear-gradient(135deg, #065f46 0%, #0d9488 55%, #38bdf8 100%)',
      url: 'https://slowroads.io/',
      useProxy: false,
      desc: 'Endless procedural 3D zen driving simulator across hills and valleys.',
    },
    {
      id: 'web-smashkarts',
      type: 'web',
      name: 'Smash Karts',
      category: '3D & Racing',
      icon: '&#x1F4A5;',
      art: 'linear-gradient(135deg, #1d4ed8 0%, #7c3aed 55%, #f59e0b 100%)',
      url: 'https://smashkarts.io/',
      useProxy: false,
      desc: '3D multiplayer kart battle arena packed with rockets and powerups.',
    },
    {
      id: 'web-drifthunters',
      type: 'web',
      name: 'Drift Hunters',
      category: '3D & Racing',
      icon: '&#x1F525;',
      art: 'linear-gradient(135deg, #18181b 0%, #dc2626 55%, #f97316 100%)',
      url: 'https://www.crazygames.com/game/drift-hunters',
      useProxy: true,
      desc: '3D car drifting simulator with full tuning, turbos, and 10 tracks.',
    },
    {
      id: 'web-madalinstunt',
      type: 'web',
      name: 'Madalin Stunt Cars 2',
      category: '3D & Racing',
      icon: '&#x1F3C1;',
      art: 'linear-gradient(135deg, #0f172a 0%, #ea580c 55%, #facc15 100%)',
      url: 'https://www.crazygames.com/game/madalin-stunt-cars-2',
      useProxy: true,
      desc: 'Open-world 3D supercar stunt sandbox with massive loops and jumps.',
    },
    {
      id: 'web-bloxdio',
      type: 'web',
      name: 'Bloxd.io',
      category: '3D & Racing',
      icon: '&#x1F9F1;',
      art: 'linear-gradient(135deg, #15803d 0%, #0284c7 55%, #eab308 100%)',
      url: 'https://bloxd.io/',
      useProxy: false,
      desc: 'Voxel 3D parkour, bedwars, survival, and creative lobbies in browser.',
    },
    {
      id: 'web-motox3mpool',
      type: 'web',
      name: 'Moto X3M Pool Party',
      category: '3D & Racing',
      icon: '&#x1F3CA;',
      art: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 55%, #f472b6 100%)',
      url: 'https://www.crazygames.com/game/moto-x3m-5-pool-party',
      useProxy: true,
      desc: 'Summer waterpark Moto X3M courses with slides and underwater loops.',
    },
    {
      id: 'web-hexgl',
      type: 'web',
      name: 'HexGL',
      category: '3D & Racing',
      icon: '&#x1F680;',
      art: 'linear-gradient(135deg, #0f172a 0%, #2563eb 55%, #f43f5e 100%)',
      url: 'https://hexgl.bkcore.com/play/',
      useProxy: false,
      desc: 'Futuristic Wipeout-style WebGL anti-gravity racing game.',
    },
    {
      id: 'web-geofs',
      type: 'web',
      name: 'GeoFS Flight Sim',
      category: '3D & Racing',
      icon: '&#x2708;&#xFE0F;',
      art: 'linear-gradient(135deg, #1e3a8a 0%, #0ea5e9 60%, #bae6fd 100%)',
      url: 'https://www.geo-fs.com/geofs.php',
      useProxy: false,
      desc: 'Free multiplayer 3D flight simulator over global satellite imagery.',
    },

    // Action & .io
    {
      id: 'web-1v1lol',
      type: 'web',
      name: '1v1.LOL',
      category: 'Action & .io',
      icon: '&#x1F3D7;&#xFE0F;',
      art: 'linear-gradient(135deg, #1e3a8a 0%, #7c3aed 55%, #38bdf8 100%)',
      url: 'https://1v1.lol/',
      useProxy: false,
      desc: 'Third-person build-and-battle arena shooter with practice and duels.',
    },
    {
      id: 'web-krunker',
      type: 'web',
      name: 'Krunker',
      category: 'Action & .io',
      icon: '&#x1F3AF;',
      art: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 55%, #fb923c 100%)',
      url: 'https://krunker.io/',
      useProxy: false,
      desc: 'Fast-paced browser FPS with custom maps and multiplayer lobbies.',
    },
    {
      id: 'web-evio',
      type: 'web',
      name: 'Ev.io',
      category: 'Action & .io',
      icon: '&#x1F916;',
      art: 'linear-gradient(135deg, #0f172a 0%, #4f46e5 55%, #22d3ee 100%)',
      url: 'https://ev.io/',
      useProxy: false,
      desc: 'Sci-fi halo-inspired multiplayer FPS with double-jumps and abilities.',
    },
    {
      id: 'web-vengeio',
      type: 'web',
      name: 'Venge.io',
      category: 'Action & .io',
      icon: '&#x1F52B;',
      art: 'linear-gradient(135deg, #3b0764 0%, #db2777 55%, #f59e0b 100%)',
      url: 'https://venge.io/',
      useProxy: false,
      desc: 'Objective-based multiplayer FPS with heroes, loadouts, and custom maps.',
    },
    {
      id: 'web-narrowone',
      type: 'web',
      name: 'Narrow.one',
      category: 'Action & .io',
      icon: '&#x1F3F9;',
      art: 'linear-gradient(135deg, #14532d 0%, #15803d 55%, #f59e0b 100%)',
      url: 'https://narrow.one/',
      useProxy: false,
      desc: 'Medieval capture-the-flag archery combat across 3D castles.',
    },
    {
      id: 'web-holeio',
      type: 'web',
      name: 'Hole.io',
      category: 'Action & .io',
      icon: '&#x1F573;&#xFE0F;',
      art: 'linear-gradient(135deg, #09090b 0%, #312e81 55%, #38bdf8 100%)',
      url: 'https://holeio.com/',
      useProxy: false,
      desc: 'Swallow cars, skyscrapers, and smaller holes to grow across the city.',
    },
    {
      id: 'web-zombsroyale',
      type: 'web',
      name: 'ZombsRoyale.io',
      category: 'Action & .io',
      icon: '&#x1FA82;',
      art: 'linear-gradient(135deg, #064e3b 0%, #059669 55%, #facc15 100%)',
      url: 'https://zombsroyale.io/',
      useProxy: false,
      desc: '100-player 2D top-down battle royale right in your browser.',
    },
    {
      id: 'web-bonkio',
      type: 'web',
      name: 'Bonk.io',
      category: 'Action & .io',
      icon: '&#x26AB;',
      art: 'linear-gradient(135deg, #1e293b 0%, #475569 55%, #ef4444 100%)',
      url: 'https://bonk.io/',
      useProxy: false,
      desc: 'Multiplayer physics knock-off arena with thousands of custom maps.',
    },
    {
      id: 'web-moomooio',
      type: 'web',
      name: 'MooMoo.io',
      category: 'Action & .io',
      icon: '&#x1F42E;',
      art: 'linear-gradient(135deg, #3f6212 0%, #65a30d 55%, #fbbf24 100%)',
      url: 'https://moomoo.io/',
      useProxy: false,
      desc: 'Gather resources, craft windmills, and defend your base with tribes.',
    },
    {
      id: 'web-territorialio',
      type: 'web',
      name: 'Territorial.io',
      category: 'Action & .io',
      icon: '&#x1F5FA;&#xFE0F;',
      art: 'linear-gradient(135deg, #0c4a6e 0%, #0369a1 55%, #22c55e 100%)',
      url: 'https://territorial.io/',
      useProxy: false,
      desc: 'Fast-paced 500-player world map territory strategy battles.',
    },
    {
      id: 'web-paperio2',
      type: 'web',
      name: 'Paper.io 2',
      category: 'Action & .io',
      icon: '&#x1F7E6;',
      art: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 55%, #ec4899 100%)',
      url: 'https://paper-io.com/',
      useProxy: true,
      desc: 'Capture territory and outmaneuver rival players in smooth 2D arenas.',
    },
    {
      id: 'web-skribbl',
      type: 'web',
      name: 'Skribbl.io',
      category: 'Action & .io',
      icon: '&#x1F58C;&#xFE0F;',
      art: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 55%, #facc15 100%)',
      url: 'https://skribbl.io/',
      useProxy: false,
      desc: 'Multiplayer drawing and word-guessing party game.',
    },
    {
      id: 'web-slither',
      type: 'web',
      name: 'Slither.io',
      category: 'Action & .io',
      icon: '&#x1F40D;',
      art: 'linear-gradient(135deg, #064e3b 0%, #059669 55%, #34d399 100%)',
      url: 'https://slither.com/io',
      useProxy: false,
      desc: 'Grow the longest glowing snake in a massive multiplayer arena.',
    },
    {
      id: 'web-diepio',
      type: 'web',
      name: 'Diep.io',
      category: 'Action & .io',
      icon: '&#x1F535;',
      art: 'linear-gradient(135deg, #0f172a 0%, #0284c7 55%, #38bdf8 100%)',
      url: 'https://diep.io/',
      useProxy: false,
      desc: 'Upgrade your tank stats and battle players across the grid.',
    },
    {
      id: 'web-voxiom',
      type: 'web',
      name: 'Voxiom.io',
      category: 'Action & .io',
      icon: '&#x1F9F1;',
      art: 'linear-gradient(135deg, #14532d 0%, #65a30d 55%, #eab308 100%)',
      url: 'https://voxiom.io/',
      useProxy: false,
      desc: '3D voxel multiplayer shooter with destructible terrain and crafting.',
    },
    {
      id: 'web-shellshock',
      type: 'web',
      name: 'Shell Shockers',
      category: 'Action & .io',
      icon: '&#x1F95A;',
      art: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 55%, #fde047 100%)',
      url: 'https://shellshock.io/',
      useProxy: false,
      desc: '3D egg-based multiplayer FPS arena in the browser.',
    },
    {
      id: 'web-agario',
      type: 'web',
      name: 'Agar.io',
      category: 'Action & .io',
      icon: '&#x1F7E3;',
      art: 'linear-gradient(135deg, #3b0764 0%, #9333ea 55%, #38bdf8 100%)',
      url: 'https://agar.io/',
      useProxy: false,
      desc: 'Eat smaller cells and split to dominate the multiplayer leaderboard.',
    },
    {
      id: 'web-gartic',
      type: 'web',
      name: 'Gartic Phone',
      category: 'Action & .io',
      icon: '&#x1F4DE;',
      art: 'linear-gradient(135deg, #4338ca 0%, #7c3aed 55%, #f472b6 100%)',
      url: 'https://garticphone.com/',
      useProxy: false,
      desc: 'Hilarious multiplayer telephone drawing & guessing party game.',
    },

    // Sandbox & Puzzle
    {
      id: 'web-minecraftclassic',
      type: 'web',
      name: 'Minecraft Classic',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F7E9;',
      art: 'linear-gradient(135deg, #166534 0%, #22c55e 55%, #78350f 100%)',
      url: 'https://classic.minecraft.net/',
      useProxy: false,
      desc: 'Official browser-playable Minecraft 0.30 Creative Mode with multiplayer links.',
    },
    {
      id: 'web-passwordgame',
      type: 'web',
      name: 'The Password Game',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F510;',
      art: 'linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #38bdf8 100%)',
      url: 'https://neal.fun/password-game/',
      useProxy: true,
      desc: 'Satisfy absurd escalating password rules, chess moves, and Paul the chicken.',
    },
    {
      id: 'web-spendbillgates',
      type: 'web',
      name: "Spend Bill Gates' Money",
      category: 'Sandbox & Puzzle',
      icon: '&#x1F4B8;',
      art: 'linear-gradient(135deg, #065f46 0%, #10b981 55%, #facc15 100%)',
      url: 'https://neal.fun/spend/',
      useProxy: true,
      desc: 'Can you spend $100 billion on yachts, jets, and teams?',
    },
    {
      id: 'web-stimulationclicker',
      type: 'web',
      name: 'Stimulation Clicker',
      category: 'Sandbox & Puzzle',
      icon: '&#x26A1;',
      art: 'linear-gradient(135deg, #701a75 0%, #ec4899 55%, #facc15 100%)',
      url: 'https://neal.fun/stimulation-clicker/',
      useProxy: true,
      desc: 'Wildly escalating clicker loaded with chaotic internet mini-distractions.',
    },
    {
      id: 'web-asteroidlauncher',
      type: 'web',
      name: 'Asteroid Launcher',
      category: 'Sandbox & Puzzle',
      icon: '&#x2604;&#xFE0F;',
      art: 'linear-gradient(135deg, #1c1917 0%, #b91c1c 55%, #f59e0b 100%)',
      url: 'https://neal.fun/asteroid-launcher/',
      useProxy: true,
      desc: 'Simulate custom asteroid impacts anywhere on Earth.',
    },
    {
      id: 'web-deepsea',
      type: 'web',
      name: 'The Deep Sea',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F419;',
      art: 'linear-gradient(135deg, #082f49 0%, #0369a1 55%, #020617 100%)',
      url: 'https://neal.fun/deep-sea/',
      useProxy: true,
      desc: 'Scroll from sunlit waves all the way down to Challenger Deep.',
    },
    {
      id: 'web-suika',
      type: 'web',
      name: 'Suika Watermelon Game',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F349;',
      art: 'linear-gradient(135deg, #991b1b 0%, #16a34a 55%, #facc15 100%)',
      url: 'https://suikagame.com/',
      useProxy: true,
      desc: 'Drop and merge physics fruits from cherries up to giant watermelons.',
    },
    {
      id: 'web-cookie',
      type: 'web',
      name: 'Cookie Clicker',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F36A;',
      art: 'linear-gradient(135deg, #78350f 0%, #b45309 55%, #f59e0b 100%)',
      url: 'https://orteil.dashnet.org/cookieclicker/',
      useProxy: false,
      desc: 'The iconic endless cookie-baking idle empire game.',
    },
    {
      id: 'web-sandspiel',
      type: 'web',
      name: 'Sandspiel',
      category: 'Sandbox & Puzzle',
      icon: '&#x23F3;',
      art: 'linear-gradient(135deg, #1e293b 0%, #0f766e 55%, #fbbf24 100%)',
      url: 'https://sandspiel.club/',
      useProxy: false,
      desc: 'Falling-sand physics sandbox with fire, water, plants, and acid.',
    },
    {
      id: 'web-infinitecraft',
      type: 'web',
      name: 'Infinite Craft',
      category: 'Sandbox & Puzzle',
      icon: '&#x2728;',
      art: 'linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #06b6d4 100%)',
      url: 'https://neal.fun/infinite-craft/',
      useProxy: true,
      desc: 'Combine elements infinitely to discover new concepts and items.',
    },
    {
      id: 'web-alchemy2',
      type: 'web',
      name: 'Little Alchemy 2',
      category: 'Sandbox & Puzzle',
      icon: '&#x2697;&#xFE0F;',
      art: 'linear-gradient(135deg, #4a044e 0%, #9333ea 55%, #f472b6 100%)',
      url: 'https://littlealchemy2.com/',
      useProxy: true,
      desc: 'Mix elements from scratch to unlock hundreds of combinations.',
    },
    {
      id: 'web-hextris',
      type: 'web',
      name: 'Hextris',
      category: 'Sandbox & Puzzle',
      icon: '&#x2B21;',
      art: 'linear-gradient(135deg, #0f172a 0%, #2563eb 55%, #22c55e 100%)',
      url: 'https://hextris.github.io/hextris/',
      useProxy: false,
      desc: 'Fast-paced hexagonal Tetris-inspired color matching puzzle.',
    },
    {
      id: 'web-jstris',
      type: 'web',
      name: 'Jstris',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F9E9;',
      art: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 55%, #06b6d4 100%)',
      url: 'https://jstris.jezevec10.com/',
      useProxy: false,
      desc: 'Ultra-responsive competitive sprint & multiplayer block stacker.',
    },
    {
      id: 'web-2048',
      type: 'web',
      name: '2048 Original',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F522;',
      art: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 55%, #facc15 100%)',
      url: 'https://play2048.co/',
      useProxy: false,
      desc: 'The official 2048 sliding number puzzle.',
    },
    {
      id: 'web-lichess',
      type: 'web',
      name: 'Lichess',
      category: 'Sandbox & Puzzle',
      icon: '&#x265F;&#xFE0F;',
      art: 'linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #a1a1aa 100%)',
      url: 'https://lichess.org/',
      useProxy: true,
      desc: 'Free, open-source online chess, puzzles, and bots.',
    },
    {
      id: 'web-tetrio',
      type: 'web',
      name: 'TETR.IO',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F7E8;',
      art: 'linear-gradient(135deg, #1e1b4b 0%, #6d28d9 55%, #22d3ee 100%)',
      url: 'https://tetr.io/',
      useProxy: false,
      desc: 'Modern competitive stacker with 40-lines sprint and multiplayer.',
    },
    {
      id: 'web-minesweeper-online',
      type: 'web',
      name: 'Minesweeper Online',
      category: 'Sandbox & Puzzle',
      icon: '&#x1F4A3;',
      art: 'linear-gradient(135deg, #1e293b 0%, #475569 55%, #f59e0b 100%)',
      url: 'https://minesweeper.online/',
      useProxy: true,
      desc: 'Competitive online Minesweeper with quests, ranks, and boards.',
    },

    // Game Portals
    {
      id: 'web-poki',
      type: 'web',
      name: 'Poki',
      category: 'Portals',
      icon: '&#x1F3AE;',
      art: 'linear-gradient(135deg, #0284c7 0%, #06b6d4 55%, #facc15 100%)',
      url: 'https://poki.com/',
      useProxy: true,
      desc: 'Huge catalog of free HTML5 web games.',
    },
    {
      id: 'web-crazygames',
      type: 'web',
      name: 'CrazyGames',
      category: 'Portals',
      icon: '&#x1F579;&#xFE0F;',
      art: 'linear-gradient(135deg, #3b0764 0%, #7e22ce 55%, #a855f7 100%)',
      url: 'https://www.crazygames.com/',
      useProxy: true,
      desc: 'WebGL, 3D, racing, and multiplayer browser games hub.',
    },
    {
      id: 'web-coolmath',
      type: 'web',
      name: 'Coolmath Games',
      category: 'Portals',
      icon: '&#x1F9EE;',
      art: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #38bdf8 100%)',
      url: 'https://www.coolmathgames.com/',
      useProxy: true,
      desc: 'Classic Run, Papa’s, logic, and skill web games.',
    },
    {
      id: 'web-hoodamath',
      type: 'web',
      name: 'Hooda Math',
      category: 'Portals',
      icon: '&#x1F4D0;',
      art: 'linear-gradient(135deg, #065f46 0%, #0284c7 55%, #84cc16 100%)',
      url: 'https://www.hoodamath.com/games/',
      useProxy: true,
      desc: 'Classroom-friendly logic, escape room, and math arcade games.',
    },
    {
      id: 'web-itch',
      type: 'web',
      name: 'itch.io HTML5',
      category: 'Portals',
      icon: '&#x1F47E;',
      art: 'linear-gradient(135deg, #881337 0%, #e11d48 55%, #fb7185 100%)',
      url: 'https://itch.io/games/html5',
      useProxy: true,
      desc: 'Thousands of indie browser HTML5 & WebGL games.',
    },
    {
      id: 'web-nealfun',
      type: 'web',
      name: 'Neal.fun',
      category: 'Portals',
      icon: '&#x1F30C;',
      art: 'linear-gradient(135deg, #0f172a 0%, #334155 55%, #22d3ee 100%)',
      url: 'https://neal.fun/',
      useProxy: true,
      desc: 'Interactive web toys, Password Game, Infinite Craft, and more.',
    },
  ];

  const BUILTIN_GAMES = [
    {
      id: 'slope',
      type: 'offline',
      isOffline: true,
      name: 'Neon Slope',
      category: 'Offline Arcade',
      icon: '&#x1F7E2;',
      art: 'linear-gradient(135deg, #065f46 0%, #10b981 55%, #06b6d4 100%)',
      controls: 'A / D or Left / Right to steer &bull; Space / W / Up to jump',
      desc: 'Roll down an endless 3D neon slope. Dodge red blocks and hit cyan boost pads!',
    },
    {
      id: 'racer',
      type: 'offline',
      isOffline: true,
      name: 'Turbo Drift',
      category: 'Offline Arcade',
      icon: '&#x1F3CE;&#xFE0F;',
      art: 'linear-gradient(135deg, #1e3a8a 0%, #0284c7 60%, #22d3ee 100%)',
      controls: 'A / D or Left / Right to steer &bull; W / Up / Space for Nitro',
      desc: 'Weave through 4-lane neon highway traffic with nitro boosts and near-miss bonuses.',
    },
    {
      id: 'runner',
      type: 'offline',
      isOffline: true,
      name: 'Cyber Runner',
      category: 'Offline Arcade',
      icon: '&#x26A1;',
      art: 'linear-gradient(135deg, #4c1d95 0%, #9333ea 55%, #ec4899 100%)',
      controls: 'Space / W / Up / Click to jump & double-jump',
      desc: 'Dash across the synthwave grid. Leap over laser spikes and ride floating platforms.',
    },
    {
      id: 'flappy',
      type: 'offline',
      isOffline: true,
      name: 'Flappy Neon',
      category: 'Offline Arcade',
      icon: '&#x1F6F8;',
      art: 'linear-gradient(135deg, #0f172a 0%, #0369a1 55%, #facc15 100%)',
      controls: 'Space / W / Up / Click to boost upward',
      desc: 'Pilot a glowing cyber drone through endless laser gates.',
    },
    {
      id: 'shooter',
      type: 'offline',
      isOffline: true,
      name: 'Space Blaster',
      category: 'Offline Arcade',
      icon: '&#x1F680;',
      art: 'linear-gradient(135deg, #312e81 0%, #2563eb 55%, #f43f5e 100%)',
      controls: 'A / D or Left / Right to move &bull; Space to fire',
      desc: 'Blast descending waves of neon alien drones before they reach your ship.',
    },
    {
      id: 'aim',
      type: 'offline',
      isOffline: true,
      name: 'Reflex Aim',
      category: 'Offline Arcade',
      icon: '&#x1F3AF;',
      art: 'linear-gradient(135deg, #7f1d1d 0%, #e11d48 60%, #fb7185 100%)',
      controls: 'Mouse click shrinking targets within 30 seconds',
      desc: 'Test your speed and accuracy with combo multipliers before targets vanish.',
    },
    {
      id: 'breaker',
      type: 'offline',
      isOffline: true,
      name: 'Neon Breaker',
      category: 'Offline Arcade',
      icon: '&#x1F9F1;',
      art: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 55%, #facc15 100%)',
      controls: 'Mouse or A / D / Left / Right to move paddle',
      desc: 'Smash glowing brick tiers and catch wide-paddle and multi-ball orbs.',
    },
    {
      id: 'snake',
      type: 'offline',
      isOffline: true,
      name: 'Neon Snake',
      category: 'Offline Arcade',
      icon: '&#x1F40D;',
      art: 'linear-gradient(135deg, #14532d 0%, #16a34a 55%, #4ade80 100%)',
      controls: 'Arrow keys or W / A / S / D to turn',
      desc: 'Classic arcade snake with glowing tail, bonus gold orbs, and rising speed.',
    },
    {
      id: 'pong',
      type: 'offline',
      isOffline: true,
      name: 'Cyber Pong',
      category: 'Offline Arcade',
      icon: '&#x1F3D3;',
      art: 'linear-gradient(135deg, #1e293b 0%, #4f46e5 55%, #ec4899 100%)',
      controls: 'W / S or Up / Down (supports 1P vs AI or 2P Local)',
      desc: 'Fast-paced neon paddle duel. First to 7 points wins the match!',
    },
    {
      id: 'tetris',
      type: 'offline',
      isOffline: true,
      name: 'Block Stack',
      category: 'Offline Arcade',
      icon: '&#x1F9E9;',
      art: 'linear-gradient(135deg, #1e1b4b 0%, #6366f1 55%, #22d3ee 100%)',
      controls: 'Left / Right move &bull; Up rotate &bull; Down soft drop &bull; Space hard drop',
      desc: 'Classic falling block puzzle with ghost landing preview and multi-line combos.',
    },
    {
      id: '2048',
      type: 'offline',
      isOffline: true,
      name: '2048 Neon',
      category: 'Offline Arcade',
      icon: '&#x1F522;',
      art: 'linear-gradient(135deg, #3b0764 0%, #7e22ce 55%, #06b6d4 100%)',
      controls: 'Arrow keys or W / A / S / D to slide tiles',
      desc: 'Merge matching neon powers of two to reach 2048 and beyond.',
    },
    {
      id: 'minesweeper',
      type: 'offline',
      isOffline: true,
      name: 'Mine Grid',
      category: 'Offline Arcade',
      icon: '&#x1F4A3;',
      art: 'linear-gradient(135deg, #1f2937 0%, #475569 55%, #f59e0b 100%)',
      controls: 'Left-click to reveal &bull; Right-click to flag mines',
      desc: '12x12 tactical minefield with safe first click and speed bonus.',
    },
  ];

  const CATEGORIES = [
    'Web Games',
    'Classroom Classics',
    'Sports & 2-Player',
    '3D & Racing',
    'Action & .io',
    'Sandbox & Puzzle',
    'Portals',
    'Offline Arcade',
    'Favorites',
    'Recent',
    'Custom',
    'All',
  ];

  function open(initialGameId = null) {
    const win = window.AetherWM.open({
      appId: 'games',
      title: 'Aether Arcade',
      iconName: 'arcade',
      width: 980,
      height: 640,
      minWidth: 580,
      minHeight: 440,
    });

    const sfx = window.AetherGamesSFX || {
      isMuted: () => false,
      setMuted: () => {},
      playJump: () => {},
      playScore: () => {},
      playHit: () => {},
      playLaser: () => {},
      playPowerup: () => {},
      playClick: () => {},
    };

    const body = win.bodyEl;
    body.innerHTML = `<div class="games-shell"></div>`;
    const shell = body.querySelector('.games-shell');

    let activeCleanup = null;
    let activeRestart = null;
    let selectedCategory = 'Web Games';
    let searchQuery = '';
    let sortAZ = false;
    let showAddDrawer = false;

    function cleanupActiveGame() {
      if (activeCleanup) {
        try {
          activeCleanup();
        } catch {
          // ignore
        }
        activeCleanup = null;
      }
      activeRestart = null;
    }

    function isWindowFocused() {
      const focused = window.AetherWM.getFocused();
      if (!focused || focused.id !== win.id) return false;
      const tag = document.activeElement && document.activeElement.tagName;
      return tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT';
    }

    function getAllGames() {
      const custom = readJson(CUSTOM_KEY, []);
      return WEB_GAMES.concat(custom).concat(BUILTIN_GAMES);
    }

    function recordRecent(gameId) {
      const recent = readJson(RECENT_KEY, []).filter((id) => id !== gameId);
      recent.unshift(gameId);
      writeJson(RECENT_KEY, recent.slice(0, 6));
    }

    function toggleFav(gameId) {
      const favs = readJson(FAVS_KEY, []);
      const idx = favs.indexOf(gameId);
      if (idx >= 0) favs.splice(idx, 1);
      else favs.push(gameId);
      writeJson(FAVS_KEY, favs);
    }

    function getMountFn(gameId) {
      const packs = [window.AetherGamesPack1, window.AetherGamesPack2, window.AetherGamesPack3];
      for (const p of packs) {
        if (p && typeof p[gameId] === 'function') return p[gameId];
      }
      return null;
    }

    function renderLobby() {
      cleanupActiveGame();
      window.AetherWM.setTitle(win.id, 'Aether Arcade — HTML5 & WebGL Games');

      const allGames = getAllGames();
      const recentIds = readJson(RECENT_KEY, []);

      shell.innerHTML = `
        <div class="arcade-lobby">
          <div class="arcade-header">
            <div class="arcade-title-block">
              <h2>Games</h2>
              <span>${WEB_GAMES.length} HTML5 / WebGL Web Games &bull; ${BUILTIN_GAMES.length} Offline Arcade Games (${WEB_GAMES.length + BUILTIN_GAMES.length} Total)</span>
            </div>
            <div class="arcade-actions">
              <input class="arcade-search" id="arc-search" type="text" placeholder="Search games..." />
              <button class="os-btn" id="arc-random-btn" title="Pick a random game">Random</button>
              <button class="os-btn ${sortAZ ? 'primary' : ''}" id="arc-sort-btn" title="Sort A-Z">A-Z</button>
              <button class="os-btn primary" id="arc-add-toggle">+ Add Game</button>
            </div>
          </div>

          <div class="arcade-add-drawer ${showAddDrawer ? '' : 'hidden'}" id="arc-add-drawer">
            <input class="settings-input" id="arc-cust-name" type="text" placeholder="Game Name (e.g. Slope)" style="max-width:190px;" />
            <input class="settings-input" id="arc-cust-url" type="text" placeholder="https://..." style="flex:1;min-width:220px;" />
            <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-muted);">
              <input type="checkbox" id="arc-cust-proxy" checked /> Route through AetherOS Proxy
            </label>
            <button class="os-btn primary" id="arc-cust-save">Save Game</button>
          </div>

          <div class="arcade-cats" id="arc-cats"></div>
          <div id="arc-recent-wrap"></div>
          <div class="arcade-grid" id="arc-grid"></div>
        </div>
      `;

      const searchIn = shell.querySelector('#arc-search');
      searchIn.value = searchQuery;
      searchIn.addEventListener('input', () => {
        searchQuery = searchIn.value;
        renderCards();
      });

      shell.querySelector('#arc-add-toggle').addEventListener('click', () => {
        showAddDrawer = !showAddDrawer;
        shell.querySelector('#arc-add-drawer').classList.toggle('hidden', !showAddDrawer);
      });

      shell.querySelector('#arc-sort-btn').addEventListener('click', (e) => {
        sortAZ = !sortAZ;
        e.currentTarget.classList.toggle('primary', sortAZ);
        renderCards();
      });

      shell.querySelector('#arc-random-btn').addEventListener('click', () => {
        const pool = getAllGames().filter((g) => selectedCategory === 'All' || selectedCategory === 'Web Games' ? g.type === 'web' || selectedCategory === 'All' : true);
        if (pool.length) {
          const pick = pool[Math.floor(Math.random() * pool.length)];
          launchGame(pick.id);
        }
      });

      shell.querySelector('#arc-cust-save').addEventListener('click', () => {
        const name = shell.querySelector('#arc-cust-name').value.trim();
        let url = shell.querySelector('#arc-cust-url').value.trim();
        const useProxy = shell.querySelector('#arc-cust-proxy').checked;
        if (!name || !url) return;
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url;

        const custom = readJson(CUSTOM_KEY, []);
        custom.push({
          id: 'custom-' + Date.now(),
          type: 'web',
          name,
          category: 'Custom',
          icon: '&#x1F579;&#xFE0F;',
          art: 'linear-gradient(135deg, #0f172a 0%, #3b82f6 60%, #8b5cf6 100%)',
          url,
          useProxy,
          isCustom: true,
        });
        writeJson(CUSTOM_KEY, custom);
        showAddDrawer = false;
        selectedCategory = 'Custom';
        renderLobby();
      });

      const catsEl = shell.querySelector('#arc-cats');
      for (const cat of CATEGORIES) {
        const pill = document.createElement('button');
        pill.className = 'arcade-cat-pill' + (cat === selectedCategory ? ' active' : '');
        pill.textContent = cat;
        pill.addEventListener('click', () => {
          selectedCategory = cat;
          catsEl.querySelectorAll('.arcade-cat-pill').forEach((p) => p.classList.toggle('active', p.textContent === cat));
          renderCards();
        });
        catsEl.appendChild(pill);
      }

      const recentWrap = shell.querySelector('#arc-recent-wrap');
      const recentGames = recentIds.map((id) => allGames.find((g) => g.id === id)).filter(Boolean);
      if (recentGames.length > 0) {
        recentWrap.innerHTML = `<div class="arcade-section-label">Recently Played</div><div class="arcade-recent-row"></div>`;
        const row = recentWrap.querySelector('.arcade-recent-row');
        for (const rg of recentGames) {
          const chip = document.createElement('button');
          chip.className = 'bookmark-chip';
          chip.innerHTML = `<span>${rg.icon}</span><span></span>`;
          chip.querySelectorAll('span')[1].textContent = rg.name;
          chip.addEventListener('click', () => launchGame(rg.id));
          row.appendChild(chip);
        }
      }

      function renderCards() {
        const grid = shell.querySelector('#arc-grid');
        grid.innerHTML = '';
        const q = searchQuery.trim().toLowerCase();
        const curFavs = readJson(FAVS_KEY, []);
        const curRecent = readJson(RECENT_KEY, []);

        let filtered = getAllGames().filter((g) => {
          if (selectedCategory === 'Favorites' && !curFavs.includes(g.id)) return false;
          else if (selectedCategory === 'Recent' && !curRecent.includes(g.id)) return false;
          else if (selectedCategory === 'Web Games' && g.type !== 'web') return false;
          else if (selectedCategory === 'Offline Arcade' && !g.isOffline) return false;
          else if (selectedCategory === 'Custom' && !g.isCustom) return false;
          else if (
            !['All', 'Favorites', 'Recent', 'Web Games', 'Offline Arcade', 'Custom'].includes(selectedCategory) &&
            g.category !== selectedCategory
          ) {
            return false;
          }

          if (
            q &&
            !g.name.toLowerCase().includes(q) &&
            !g.category.toLowerCase().includes(q) &&
            !(g.desc || '').toLowerCase().includes(q)
          ) {
            return false;
          }
          return true;
        });

        if (sortAZ) {
          filtered = filtered.slice().sort((a, b) => a.name.localeCompare(b.name));
        }

        if (filtered.length === 0) {
          grid.innerHTML = `<div style="color:var(--text-muted);font-size:13px;padding:24px;">No games match this filter.</div>`;
          return;
        }

        for (const g of filtered) {
          const isFav = curFavs.includes(g.id);
          const best = getBestScore(g.id);
          const isWeb = g.type === 'web';
          const card = document.createElement('div');
          card.className = 'arcade-card';
          card.title = g.desc || g.url || g.name;
          card.innerHTML = `
            <div class="arcade-card-art" style="background:${g.art};">
              <span class="arcade-card-icon">${g.icon}</span>
              <button class="arcade-fav-btn ${isFav ? 'active' : ''}" title="Favorite">${isFav ? '&#x2605;' : '&#x2606;'}</button>
              ${g.isCustom ? '<button class="arcade-del-btn" title="Delete">&times;</button>' : ''}
            </div>
            <div class="arcade-card-scrim">
              <div class="arcade-card-title"></div>
              <div class="arcade-card-meta">
                <span></span>
                <span>${isWeb ? (g.useProxy ? 'Proxy' : 'Direct') : best > 0 ? 'Best: ' + best : 'Offline'}</span>
              </div>
            </div>
          `;
          card.querySelector('.arcade-card-title').textContent = g.name;
          card.querySelector('.arcade-card-meta span').textContent = g.category;

          card.querySelector('.arcade-fav-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleFav(g.id);
            renderCards();
          });

          const delBtn = card.querySelector('.arcade-del-btn');
          if (delBtn) {
            delBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              const next = readJson(CUSTOM_KEY, []).filter((c) => c.id !== g.id);
              writeJson(CUSTOM_KEY, next);
              renderLobby();
            });
          }

          card.addEventListener('click', () => launchGame(g.id));
          grid.appendChild(card);
        }
      }

      renderCards();
    }

    function createOverlay(meta) {
      const el = document.createElement('div');
      el.className = 'game-overlay';
      el.innerHTML = `
        <div class="game-overlay-card">
          <div class="game-overlay-icon">${meta.icon}</div>
          <h2 class="game-overlay-title"></h2>
          <p class="game-overlay-desc"></p>
          <div class="game-overlay-controls">${meta.controls}</div>
          <button class="os-btn primary game-start-btn">Play Now</button>
        </div>
      `;
      const titleEl = el.querySelector('.game-overlay-title');
      const descEl = el.querySelector('.game-overlay-desc');
      const btnEl = el.querySelector('.game-start-btn');

      titleEl.textContent = meta.name;
      descEl.textContent = meta.desc;

      let startCb = null;
      btnEl.addEventListener('click', () => {
        if (startCb) startCb();
      });

      return {
        el,
        onStart(cb) {
          startCb = cb;
        },
        hide() {
          el.classList.add('hidden');
        },
        showReady() {
          titleEl.textContent = meta.name;
          descEl.textContent = meta.desc;
          btnEl.textContent = 'Play Now';
          el.classList.remove('hidden');
        },
        showGameOver(finalScore, best, reason) {
          titleEl.textContent = 'Game Over';
          descEl.textContent = `${reason} Score: ${finalScore} • Best: ${best}`;
          btnEl.textContent = 'Play Again';
          el.classList.remove('hidden');
        },
      };
    }

    function launchGame(gameId) {
      cleanupActiveGame();
      const game = getAllGames().find((g) => g.id === gameId);
      if (!game) {
        renderLobby();
        return;
      }

      recordRecent(game.id);
      window.AetherWM.setTitle(win.id, `${game.name} — Aether Arcade`);

      const isWeb = game.type === 'web';

      shell.innerHTML = `
        <div class="games-bar">
          <div style="display:flex;align-items:center;gap:10px;">
            <button class="os-btn" id="g-back-btn">&#x2190; Library</button>
            <span style="font-weight:700;font-size:14px;">${game.icon} <span id="g-active-name"></span></span>
          </div>
          <div class="games-meta-right">
            ${
              isWeb
                ? `<button class="os-btn" id="g-mode-btn" title="Switch between Direct embed and AetherOS Proxy"></button>
                   <button class="os-btn" id="g-reload-btn" title="Reload Game">&#x21BB; Reload</button>
                   <button class="os-btn" id="g-browser-btn" title="Open in Aether Browser">&#x1F310; Open in Browser</button>`
                : `<span class="game-stat-badge">Score: <strong id="g-score">0</strong></span>
                   <span class="game-stat-badge">Best: <strong id="g-best">${getBestScore(game.id)}</strong></span>
                   <button class="os-btn" id="g-mute-btn">${sfx.isMuted() ? '&#x1F507;' : '&#x1F50A;'}</button>
                   <button class="os-btn" id="g-pad-btn" title="Toggle Touch Gamepad">&#x1F3AE; Pad</button>
                   <button class="os-btn primary" id="g-restart-btn">Restart</button>`
            }
            <button class="os-btn" id="g-fs-btn" title="Fullscreen">&#x26F6;</button>
          </div>
        </div>
        ${
          isWeb
            ? `<div class="web-game-hint">Blank/refused frame? Toggle <strong>Mode: Proxy / Direct</strong>, or click <strong>Open in Browser</strong>.</div>`
            : ''
        }
        <div class="games-stage"></div>
      `;

      shell.querySelector('#g-active-name').textContent = game.name;
      const stageEl = shell.querySelector('.games-stage');

      shell.querySelector('#g-back-btn').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        renderLobby();
      });

      shell.querySelector('#g-fs-btn').addEventListener('click', () => {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else if (stageEl.requestFullscreen) {
          stageEl.requestFullscreen().catch(() => {});
        }
      });

      if (isWeb) {
        let useProxy = Boolean(game.useProxy);
        const modeBtn = shell.querySelector('#g-mode-btn');
        const iframe = document.createElement('iframe');
        iframe.className = 'browser-frame';
        iframe.setAttribute(
          'allow',
          'autoplay; fullscreen; gamepad; pointer-lock; clipboard-read; clipboard-write'
        );
        iframe.setAttribute('allowfullscreen', '');
        iframe.setAttribute(
          'sandbox',
          'allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-same-origin allow-scripts allow-storage-access-by-user-activation'
        );

        function loadWebFrame() {
          modeBtn.textContent = useProxy ? 'Mode: Proxy' : 'Mode: Direct';
          iframe.src = useProxy ? toProxyUrl(game.url) : game.url;
        }

        modeBtn.addEventListener('click', () => {
          useProxy = !useProxy;
          loadWebFrame();
        });

        shell.querySelector('#g-reload-btn').addEventListener('click', loadWebFrame);
        shell.querySelector('#g-browser-btn').addEventListener('click', () => {
          window.AetherApps.Browser.openUrlInBrowser(game.url);
        });

        stageEl.appendChild(iframe);
        loadWebFrame();
        return;
      }

      // Offline built-in game
      const scoreEl = shell.querySelector('#g-score');
      const bestEl = shell.querySelector('#g-best');
      const muteBtn = shell.querySelector('#g-mute-btn');
      const padBtn = shell.querySelector('#g-pad-btn');
      const restartBtn = shell.querySelector('#g-restart-btn');

      muteBtn.addEventListener('click', () => {
        sfx.setMuted(!sfx.isMuted());
        muteBtn.innerHTML = sfx.isMuted() ? '&#x1F507;' : '&#x1F50A;';
      });

      function updateHud(score) {
        const s = Math.floor(score || 0);
        scoreEl.textContent = String(s);
        const best = saveBestScore(game.id, s);
        bestEl.textContent = String(best);
      }

      const mountFn = getMountFn(game.id);
      if (!mountFn) {
        stageEl.innerHTML = `<div style="color:#fca5a5;">Game module "${game.id}" failed to load.</div>`;
        return;
      }

      const mounted = mountFn({
        stageEl,
        meta: game,
        isWindowFocused,
        updateHud,
        getBestScore,
        createOverlay,
        sfx,
      });

      const padEl = document.createElement('div');
      padEl.className = 'touch-gamepad hidden';
      padEl.innerHTML = `
        <div class="touch-dpad">
          <div></div>
          <button type="button" class="touch-pad-btn" data-key="ArrowUp" data-code="ArrowUp" data-kc="38">&#x25B2;</button>
          <div></div>
          <button type="button" class="touch-pad-btn" data-key="ArrowLeft" data-code="ArrowLeft" data-kc="37">&#x25C0;</button>
          <div></div>
          <button type="button" class="touch-pad-btn" data-key="ArrowRight" data-code="ArrowRight" data-kc="39">&#x25B6;</button>
          <div></div>
          <button type="button" class="touch-pad-btn" data-key="ArrowDown" data-code="ArrowDown" data-kc="40">&#x25BC;</button>
          <div></div>
        </div>
        <div class="touch-actions">
          <button type="button" class="touch-pad-btn touch-pad-action" data-key=" " data-code="Space" data-kc="32">JUMP / FIRE</button>
        </div>
      `;
      stageEl.appendChild(padEl);

      function sendKeyEvent(type, btn) {
        const key = btn.dataset.key;
        const code = btn.dataset.code;
        const kc = Number(btn.dataset.kc || 0);
        const evOpts = { key, code, keyCode: kc, which: kc, bubbles: true, cancelable: true };
        window.dispatchEvent(new KeyboardEvent(type, evOpts));
        document.dispatchEvent(new KeyboardEvent(type, evOpts));
      }

      const activePadButtons = new Set();
      padEl.querySelectorAll('.touch-pad-btn').forEach((btn) => {
        let down = false;
        const press = (e) => {
          e.preventDefault();
          e.stopPropagation();
          window.AetherWM.focus(win.id);
          if (down) return;
          down = true;
          activePadButtons.add(btn);
          btn.classList.add('pressed');
          sendKeyEvent('keydown', btn);
        };
        const release = (e) => {
          if (e) e.preventDefault();
          if (!down) return;
          down = false;
          activePadButtons.delete(btn);
          btn.classList.remove('pressed');
          sendKeyEvent('keyup', btn);
        };
        btn.addEventListener('pointerdown', press);
        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);
        btn.addEventListener('pointerleave', release);
      });

      let padVisible = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      function syncPadVisibility() {
        padEl.classList.toggle('hidden', !padVisible);
        padBtn.classList.toggle('primary', padVisible);
      }
      syncPadVisibility();

      padBtn.addEventListener('click', () => {
        padVisible = !padVisible;
        syncPadVisibility();
      });

      activeCleanup = () => {
        for (const btn of activePadButtons) {
          sendKeyEvent('keyup', btn);
        }
        activePadButtons.clear();
        if (mounted && typeof mounted.cleanup === 'function') mounted.cleanup();
      };
      activeRestart = mounted.restart;

      restartBtn.addEventListener('click', () => {
        if (activeRestart) activeRestart();
      });
    }

    win.onClose = () => {
      cleanupActiveGame();
    };

    if (initialGameId) {
      launchGame(initialGameId);
    } else {
      renderLobby();
    }

    return win;
  }

  window.AetherApps.Games = { open };
})();
