"""Read GeoSite protobuf lists, including attributes such as microsoft@cn."""


def varint(data, pos):
    value = 0
    for shift in range(0, 70, 7):
        if pos >= len(data):
            raise ValueError("truncated GeoSite varint")
        byte = data[pos]
        pos += 1
        value |= (byte & 127) << shift
        if byte < 128:
            return value, pos
    raise ValueError("invalid GeoSite varint")


def fields(data):
    pos = 0
    while pos < len(data):
        tag, pos = varint(data, pos)
        number, wire = divmod(tag, 8)
        if not number or wire not in (0, 1, 2, 5):
            raise ValueError("invalid GeoSite tag")
        if wire == 0:
            value, pos = varint(data, pos)
        else:
            if wire == 2:
                size, pos = varint(data, pos)
            else:
                size = 8 if wire == 1 else 4
            if pos + size > len(data):
                raise ValueError("truncated GeoSite field")
            value = data[pos:pos + size]
            pos += size
        yield number, value


def required(config):
    names = {rule.split(",")[1] for rule in config["rules"] if rule.startswith("GEOSITE,")}
    for key in config["dns"]["nameserver-policy"]:
        if key.startswith("geosite:"):
            names.update(key[8:].split(","))
    return names


def counts(data, names):
    result = dict.fromkeys(names, 0)
    targets = {name.partition("@")[0] for name in names}
    for tag, group in fields(data):
        if tag != 1:
            continue
        name = next((v.decode().lower() for k, v in fields(group) if k == 1), "")
        if name not in targets:
            continue
        for key, domain in fields(group):
            if key != 2:
                continue
            parts = list(fields(domain))
            if not any(k == 2 and v for k, v in parts):
                continue
            if name in result:
                result[name] += 1
            for k, attr in parts:
                if k == 3:
                    for field, value in fields(attr):
                        if field == 1:
                            qualified = name + "@" + value.decode().lower()
                            if qualified in result:
                                result[qualified] += 1
    return result
