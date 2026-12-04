<?php

declare(strict_types=1);

namespace Softspring\CmsBundle\Test\Unit\DependencyInjection\Compiler;

use PHPUnit\Framework\TestCase;
use Softspring\CmsBundle\DependencyInjection\Compiler\RemoveDuplicatedStringLoaderExtensionPass;
use stdClass;
use Symfony\Component\DependencyInjection\ContainerBuilder;
use Symfony\Component\DependencyInjection\Definition;
use Twig\Extension\StringLoaderExtension;

class RemoveDuplicatedStringLoaderExtensionPassTest extends TestCase
{
    public function testKeepsTheCmsExtensionWhenNoOtherServiceRegistersIt(): void
    {
        $container = $this->createContainer();

        (new RemoveDuplicatedStringLoaderExtensionPass())->process($container);

        $this->assertTrue($container->hasDefinition(RemoveDuplicatedStringLoaderExtensionPass::SERVICE_ID));
    }

    public function testRemovesTheCmsExtensionWhenAnotherServiceRegistersIt(): void
    {
        $container = $this->createContainer();
        $container->setDefinition('sylius_admin.twig.extension.string_loader', (new Definition(StringLoaderExtension::class))->addTag('twig.extension'));

        (new RemoveDuplicatedStringLoaderExtensionPass())->process($container);

        $this->assertFalse($container->hasDefinition(RemoveDuplicatedStringLoaderExtensionPass::SERVICE_ID));
        $this->assertTrue($container->hasDefinition('sylius_admin.twig.extension.string_loader'));
    }

    public function testResolvesParameterClassNames(): void
    {
        $container = $this->createContainer();
        $container->setParameter('app.string_loader.class', StringLoaderExtension::class);
        $container->setDefinition('app.string_loader', (new Definition('%app.string_loader.class%'))->addTag('twig.extension'));

        (new RemoveDuplicatedStringLoaderExtensionPass())->process($container);

        $this->assertFalse($container->hasDefinition(RemoveDuplicatedStringLoaderExtensionPass::SERVICE_ID));
    }

    public function testIgnoresOtherTwigExtensions(): void
    {
        $container = $this->createContainer();
        $container->setDefinition('app.other_extension', (new Definition(stdClass::class))->addTag('twig.extension'));

        (new RemoveDuplicatedStringLoaderExtensionPass())->process($container);

        $this->assertTrue($container->hasDefinition(RemoveDuplicatedStringLoaderExtensionPass::SERVICE_ID));
    }

    public function testDoesNothingWithoutTheCmsExtension(): void
    {
        $container = new ContainerBuilder();
        $container->setDefinition('sylius_admin.twig.extension.string_loader', (new Definition(StringLoaderExtension::class))->addTag('twig.extension'));

        (new RemoveDuplicatedStringLoaderExtensionPass())->process($container);

        $this->assertTrue($container->hasDefinition('sylius_admin.twig.extension.string_loader'));
    }

    private function createContainer(): ContainerBuilder
    {
        $container = new ContainerBuilder();
        $container->setDefinition(RemoveDuplicatedStringLoaderExtensionPass::SERVICE_ID, (new Definition(StringLoaderExtension::class))->addTag('twig.extension'));

        return $container;
    }
}
