<?php

declare(strict_types=1);

namespace Softspring\CmsBundle\DependencyInjection\Compiler;

use Symfony\Component\DependencyInjection\Compiler\CompilerPassInterface;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Twig\Extension\StringLoaderExtension;

/**
 * Twig throws an exception when an extension class is registered twice.
 * Other bundles (for example the Sylius 2 admin) can also register StringLoaderExtension.
 */
class RemoveDuplicatedStringLoaderExtensionPass implements CompilerPassInterface
{
    public const SERVICE_ID = 'sfs_cms.twig.extension.loader';

    public function process(ContainerBuilder $container): void
    {
        if (!$container->hasDefinition(self::SERVICE_ID)) {
            return;
        }

        foreach (array_keys($container->findTaggedServiceIds('twig.extension')) as $serviceId) {
            if (self::SERVICE_ID === $serviceId) {
                continue;
            }

            $class = $container->getParameterBag()->resolveValue($container->findDefinition($serviceId)->getClass() ?? $serviceId);

            if (StringLoaderExtension::class === $class) {
                $container->removeDefinition(self::SERVICE_ID);

                return;
            }
        }
    }
}
