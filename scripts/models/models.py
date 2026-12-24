"""Every model by file name, in build order."""
import bushes
import crops
import grass
import ground
import house
import rocks
import shrubs
import tall
import tree

MODELS = {f.__name__.replace('_', '-'): f for part in (rocks, grass, crops, bushes, tall, shrubs, ground, tree, house) for f in part.MODELS}

import barrel  # noqa: E402
import pump  # noqa: E402
import still  # noqa: E402
import furnace  # noqa: E402
import grinder  # noqa: E402

MACHINES = (furnace, still, pump, barrel, grinder,)
MODELS |= {f.__name__.replace('_', '-'): f for part in MACHINES for f in part.MODELS}


import warehouse  # noqa: E402

MODELS |= {f.__name__.replace('_', '-'): f for f in warehouse.MODELS}


import boxes  # noqa: E402
import fences  # noqa: E402
import stores  # noqa: E402
import waterworks  # noqa: E402

MODELS |= {f.__name__.replace('_', '-'): f for part in (stores, boxes, waterworks, fences) for f in part.MODELS}


import beehive  # noqa: E402
import compost  # noqa: E402
import jam  # noqa: E402
import mill  # noqa: E402
import station  # noqa: E402

MODELS |= {f.__name__.replace('_', '-'): f for part in (mill, jam, compost, beehive, station) for f in part.MODELS}


import trailers  # noqa: E402
import vehicles  # noqa: E402

MODELS |= {f.__name__.replace('_', '-'): f for part in (vehicles, trailers) for f in part.MODELS}
