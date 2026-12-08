export function parseRupeesToPaisa(input:string | number):number{

    const raw = String(input).trim();

    if(!/^\d+(\.\d{1,2})?$/.test(raw)){
        throw new Error("Invalid price format. Use up to 2 decimal places (e.g., 199.50).");
    }

    const [rupeesPart="0", paisaPart=""] = raw.split(".");
    const rupees = Number.parseInt(rupeesPart, 10);
    const paisa = Number.parseInt(paisaPart.padEnd(2,"0"),10);

    return rupees * 100 + paisa;
}