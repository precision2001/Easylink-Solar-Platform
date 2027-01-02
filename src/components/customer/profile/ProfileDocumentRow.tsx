import { PortalIcon } from "@/components/customer/portal/PortalIcon";

type Props = {
  name: string;
  sizeLabel: string;
  url: string;
};

export function ProfileDocumentRow({ name, sizeLabel, url }: Props) {
  return (
    <a href={url} download={name} target="_blank" rel="noopener noreferrer" aria-label={`Download ${name}`} className="hp-doc">
      <b>{name}</b>
      <i>{sizeLabel}</i>
      <PortalIcon name="download" size={22} />
    </a>
  );
}
