import { expect, it } from "vitest";
import { stepTime } from "./step-time";

it.each([
	["Fry the onions for 5 minutes.", 5, "cook"],
	["Bake for 30 to 40 minutes, until golden.", 40, "bake"],
	["Simmer for 1 hour 30 minutes.", 90, "cook"],
	["Cook for 1 1/2 hours.", 90, "cook"],
	["Let the dough rise for an hour. Knead it for 5 minutes.", 65, "rest"],
	["Fry for 3 minutes per side.", 6, "cook"],
	["Chill the mix for half an hour before you bake it.", 30, "rest"],
	["25-minute boil", 25, "cook"],
	["Zwiebeln 5 Minuten anschwitzen.", 5, "cook"],
	["Den Teig 1,5 Std. ruhen lassen.", 90, "rest"],
	["Ca. 30–35 Min. bei 180 °C backen", 35, "bake"],
	["Marinate the meat for 12 hours in the fridge.", 720, "marinate"],
	["Über Nacht, mindestens 8 Stunden, marinieren.", 480, "marinate"],
	["Put it back and cook for 5 minutes.", 5, "cook"],
	["Eine halbe Stunde ziehen lassen.", 30, "rest"],
	["10 Min. köcheln, dann 1 Stunde kalt stellen", 70, "rest"],
	["Knead for 10 minutes.", 10, undefined],
])("%s", (text, minutes, kind) => {
	expect(stepTime(text)).toEqual({ minutes, kind });
});

it.each([
	"Add 5 minced cloves.",
	"Heat the oven to 180 °C.",
	"Stir every 5 minutes.",
	"Nach 10 Minuten wenden.",
	"Mix 3 eggs and 2 hearts.",
])("no time: %s", (text) => {
	expect(stepTime(text)).toBeUndefined();
});
