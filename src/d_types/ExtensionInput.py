from typing import List, Optional

from pydantic import BaseModel

class IntallExtensionInput(BaseModel):
    extensionName: str
    extensionDescription:Optional[str] = None
    extensionType: str
    extensionId: str    
    downloadUrl: str
    fallbackDownloadUrl: Optional[str] = None
    versionId:str
    version:str


class UninstallExtensionInput(BaseModel):
    extensionType: str
    extensionId: str


class GetInstallExtensionInfoInput(BaseModel):
    extensionType: Optional[str] = None
    extensionTypes: Optional[List[str]] = None
    extensionId: Optional[str] = None


class UpdateExtensionInput(BaseModel):
    extensionName: str
    extensionDescription: Optional[str] = None
    extensionType: str
    extensionId: str
    downloadUrl: str
    fallbackDownloadUrl: Optional[str] = None
    versionId: str
    version: str


class ToggleExtensionActiveInput(BaseModel):
    extensionType: str
    extensionId: str
    active: bool


class InstallFromRepoInput(BaseModel):
    repoUrl: str


class ImportLocalPluginInput(BaseModel):
    zipPath: str


class RemoveLocalPluginInput(BaseModel):
    extensionId: str
